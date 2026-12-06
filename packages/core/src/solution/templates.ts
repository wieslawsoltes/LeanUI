import { clonePreset } from '../presets/index.js';
import type {
  LeanUIModule,
  LeanUIProject,
  LeanUISolution,
  ModuleTemplateMeta,
  ProjectTemplateCreateOptions,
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
import { createScratchpadBoardFromTemplate } from './scratchpad.js';
import { autoGenerateTestsForModule } from '../testing/index.js';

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
  },
  {
    id: 'domain_entity_model',
    name: 'Domain Aggregate & Entity Model',
    kind: 'domain',
    category: 'Domain & DI',
    defaultFolder: 'Domain/Models',
    defaultName: 'OrderDomainModel',
    description: 'Domain object model with primary keys, foreign-key references, and formally verified Lean 4 domain invariants.',
    tags: ['domain', 'entity', 'aggregate', 'ddd'],
    createGraph: (name) => ({
      title: name,
      nodes: [
        {
          id: uid('dom'),
          category: 'domain',
          kind: 'domain_entity',
          name: `${name}Entity`,
          entityKind: 'aggregate',
          namespace: 'App.Domain',
          tableName: name.toLowerCase(),
          fields: [
            { name: 'id', type: 'Nat', primaryKey: true, required: true, unique: true, columnName: 'id' },
            { name: 'title', type: 'String', required: true, columnName: 'title' },
            { name: 'amount', type: 'Nat', required: true, defaultValue: '0', validationExpr: 'amount >= 0', columnName: 'amount' }
          ],
          invariants: ['amount >= 0'],
          x: 60,
          y: 60
        }
      ],
      edges: []
    })
  },
  {
    id: 'db_orm_repository',
    name: 'Database / ORM Mapping & Repository',
    kind: 'domain',
    category: 'Domain & DI',
    defaultFolder: 'Infrastructure/Database',
    defaultName: 'OrdersDbMapping',
    description: 'SQL/EF Core/Diesel table mapping with columns, indexes, FK relations, seed rows, and auto-generated SQL DDL.',
    tags: ['orm', 'database', 'sql', 'repository'],
    createGraph: (name) => {
      const entId = uid('dom');
      const dbId = uid('dbm');
      return {
        title: name,
        nodes: [
          {
            id: entId,
            category: 'domain',
            kind: 'domain_entity',
            name: 'OrderRecord',
            entityKind: 'entity',
            namespace: 'App.Domain',
            tableName: 'orders',
            fields: [
              { name: 'id', type: 'Nat', primaryKey: true, required: true, unique: true, columnName: 'id' },
              { name: 'customer', type: 'String', required: true, columnName: 'customer' },
              { name: 'total', type: 'Nat', required: true, defaultValue: '0', columnName: 'total' }
            ],
            invariants: ['total >= 0'],
            x: 40,
            y: 60
          },
          {
            id: dbId,
            category: 'domain',
            kind: 'db_mapping',
            name,
            dialect: 'postgres',
            tableName: 'orders',
            schemaName: 'public',
            entityName: 'OrderRecord',
            primaryKey: 'id',
            columns: [
              { property: 'id', column: 'id', sqlType: 'INTEGER', primaryKey: true, autoIncrement: true },
              { property: 'customer', column: 'customer', sqlType: 'VARCHAR(160)', nullable: false, indexed: true },
              { property: 'total', column: 'total', sqlType: 'INTEGER', nullable: false }
            ],
            relations: [],
            indexes: ['customer'],
            seedRows: [{ id: 1, customer: 'Ada Lovelace', total: 4200 }],
            x: 340,
            y: 60
          }
        ],
        edges: [{ id: uid('e'), fromNode: entId, fromPort: 'model', toNode: dbId, toPort: 'entity' }]
      };
    }
  },
  {
    id: 'di_service_container',
    name: 'IoC / DI Services & Composition Root',
    kind: 'service',
    category: 'Domain & DI',
    defaultFolder: 'Services/DI',
    defaultName: 'AccountDiServices',
    description: 'Service Contract, Concrete Service Class, Mock Double, and verified IoC Container with circular & captive checks.',
    tags: ['di', 'ioc', 'service', 'mock'],
    createGraph: (name) => {
      const g = clonePreset('di_simple');
      g.title = name;
      return g;
    }
  },
  {
    id: 'mock_fault_double',
    name: 'Clean Architecture ORM + Mock Showcase',
    kind: 'service',
    category: 'Domain & DI',
    defaultFolder: 'Services/CleanArch',
    defaultName: 'CleanArchCommerce',
    description: 'Complete Clean Architecture module with Domain Entities, PostgreSQL Mapping, IoC Container, Services, and Fault-Injection Mocks.',
    tags: ['clean-arch', 'orm', 'di', 'mock'],
    createGraph: (name) => {
      const g = clonePreset('clean_arch_orm');
      g.title = name;
      return g;
    }
  },
  {
    id: 'di_node_graph_composable',
    name: 'Visual Node-Graph DI/IoC & Service Sub-Programs',
    kind: 'service',
    category: 'Domain & DI',
    defaultFolder: 'Services/NodeGraphDI',
    defaultName: 'DiNodeGraphStudio',
    description: 'Every DI/ORM/Service part defined via atomic nodes (DomainField, DbColumn, ServiceMethod, DiBinding, MockStub) and drill-down Sub-Programs.',
    tags: ['di', 'ioc', 'service-method', 'subprogram', 'di-module'],
    createGraph: (name) => {
      const g = clonePreset('di_node_graph_studio');
      g.title = name;
      return g;
    }
  },
  {
    id: 'di_modular_subprogram_stack',
    name: 'Reusable Multi-Module DI Sub-Programs Stack',
    kind: 'service',
    category: 'Domain & DI',
    defaultFolder: 'Services/ModularDI',
    defaultName: 'ModularDiSubPrograms',
    description: 'Composes AuthDiModule, BillingDiModule, and AnalyticsSubProgram into a verified RootCompositionContainer with dual live mocks.',
    tags: ['di', 'ioc', 'di-module', 'subprogram', 'clean-arch'],
    createGraph: (name) => {
      const g = clonePreset('di_modular_subprograms');
      g.title = name;
      return g;
    }
  },
  {
    id: 'canvas_2d_drawing',
    name: '2D Vector Canvas & Shapes Board',
    kind: 'screen',
    category: 'Graphics & 3D',
    defaultFolder: 'Graphics/2D',
    defaultName: 'VectorCanvasView',
    description: 'Interactive 2D Drawing Canvas with reactive Shapes, DrawingContext overlay, and Pen/Rect/Circle/Line drawing toolbar.',
    tags: ['canvas', '2d', 'shapes', 'drawing-context'],
    createGraph: (name) => {
      const g = clonePreset('canvas_2d_studio');
      g.title = name;
      return g;
    }
  },
  {
    id: 'draw_ctx_node_program',
    name: '2D DrawingContext Node Program & Sub-Programs',
    kind: 'screen',
    category: 'Graphics & 3D',
    defaultFolder: 'Graphics/2D',
    defaultName: 'DrawCtxNodeProgramView',
    description: 'Main-program chained DrawCmd2D nodes + double-clickable DrawGroup2D & DrawingContext visual sub-programs with trig/loop expressions.',
    tags: ['canvas', '2d', 'draw-cmd', 'subprogram', 'drawing-context'],
    createGraph: (name) => {
      const g = clonePreset('draw_ctx_program_studio');
      g.title = name;
      return g;
    }
  },
  {
    id: 'procedural_3d_scene_graph',
    name: '3D Procedural Scene Graph & Materials Studio',
    kind: 'screen',
    category: 'Graphics & 3D',
    defaultFolder: 'Graphics/3D',
    defaultName: 'Procedural3DAssemblyView',
    description: 'Hierarchical Transform3D instanced sub-program arrays, Camera3D, procedural Material3D shaders (plasma/checker/fresnel) & Gear/Capsule/Prism meshes.',
    tags: ['webgl', '3d', 'transform-3d', 'camera-3d', 'material-3d', 'subprogram'],
    createGraph: (name) => {
      const g = clonePreset('procedural_3d_assembly');
      g.title = name;
      return g;
    }
  },
  {
    id: 'hybrid_2d_3d_cad',
    name: 'Hybrid 2D Node-Graph HUD + 3D CAD Assembly',
    kind: 'screen',
    category: 'Graphics & 3D',
    defaultFolder: 'Graphics/Hybrid',
    defaultName: 'HybridCadHudView',
    description: 'Unified ViewModel driving a 2D DrawCmd HUD + SubProgram oscilloscope alongside a 3D WebGL turbine assembly.',
    tags: ['canvas', 'webgl', '2d', '3d', 'hud', 'cad', 'subprogram'],
    createGraph: (name) => {
      const g = clonePreset('hybrid_2d_3d_cad_hud');
      g.title = name;
      return g;
    }
  },
  {
    id: 'drawing_context_custom',
    name: 'Low-Level DrawingContext Custom Visual',
    kind: 'design',
    category: 'Graphics & 3D',
    defaultFolder: 'Graphics/DrawingContext',
    defaultName: 'GaugeDrawingContext',
    description: 'Imperative low-level DrawingContext pipeline with gradients, arcs, paths, transforms, and reactive state telemetry.',
    tags: ['drawing-context', 'canvas', 'visual-api'],
    createGraph: (name) => {
      const rootId = uid('v');
      const canvasId = uid('v');
      const ctxId = uid('ctx');
      const stId = uid('st');
      return {
        title: name,
        nodes: [
          { id: stId, category: 'viewmodel', kind: 'state', name: 'progress', leanType: 'Nat', initValue: '72', x: 40, y: 60 },
          {
            id: ctxId,
            category: 'design',
            kind: 'drawing_context',
            name: `${name}Ctx`,
            description: 'Custom radial gauge drawn via immediate DrawingContext primitives',
            commands: [
              { op: 'setGradient', xExpr: '0', yExpr: '0', x2Expr: '380', y2Expr: '220', color: '#0f172a', color2: '#1e293b' },
              { op: 'drawArc', xExpr: '190', yExpr: '115', rExpr: '72', startAngleExpr: '0', endAngleExpr: '360', strokeColor: '#334155', lineWidth: 10 },
              { op: 'drawArc', xExpr: '190', yExpr: '115', rExpr: '72', startAngleExpr: '0', endAngleExpr: 'progress * 3', strokeColor: '#10b981', lineWidth: 10 },
              { op: 'drawText', xExpr: '152', yExpr: '120', text: '{progress}%', color: '#f8fafc', font: '700 24px Inter, system-ui, sans-serif' }
            ],
            script: '',
            x: 320,
            y: 60
          },
          { id: rootId, category: 'view', kind: 'container', name: `${name}Root`, tag: 'section', layout: 'col', styleVariant: 'card', x: 600, y: 40 },
          {
            id: canvasId,
            category: 'view',
            kind: 'canvas_2d',
            name: `${name}Canvas`,
            widthPx: 380,
            heightPx: 220,
            bgHex: '#0f172a',
            showGrid: false,
            gridStepPx: 20,
            interactiveDraw: true,
            brushColor: '#10b981',
            brushWidth: 2,
            activeTool: 'pen',
            ariaLabel: `${name} DrawingContext Surface`,
            x: 880,
            y: 60
          }
        ],
        edges: [
          { id: uid('e'), fromNode: stId, fromPort: 'val', toNode: ctxId, toPort: 'data' },
          { id: uid('e'), fromNode: ctxId, fromPort: 'draw', toNode: canvasId, toPort: 'draw' },
          { id: uid('e'), fromNode: rootId, fromPort: 'children', toNode: canvasId, toPort: 'parent' }
        ]
      };
    }
  },
  {
    id: 'webgl_3d_scene',
    name: '3D WebGL Model & Scene Viewport',
    kind: 'screen',
    category: 'Graphics & 3D',
    defaultFolder: 'Graphics/3D',
    defaultName: 'WebGLSceneView',
    description: 'Hardware-accelerated WebGL 3D Viewport with procedural meshes, custom Wavefront .obj geometry, lights, and orbit camera.',
    tags: ['webgl', '3d', 'models', 'obj', 'viewport'],
    createGraph: (name) => {
      const g = clonePreset('webgl_3d_studio');
      g.title = name;
      return g;
    }
  },
  {
    id: 'rich_doc_page',
    name: 'Rich Text Document & WYSIWYG Editor',
    kind: 'screen',
    category: 'Rich Documents',
    defaultFolder: 'Documents/Editor',
    defaultName: 'SpecificationDocument',
    description: 'Interactive multi-section Rich Text Document with live WYSIWYG toolbar, outline TOC, checklists, tables, callouts & multi-format export.',
    tags: ['richtext', 'document', 'wysiwyg', 'export'],
    createGraph: (name) => {
      const g = clonePreset('rich_doc_editor');
      g.title = name;
      return g;
    }
  },
  {
    id: 'dynamic_report_doc',
    name: 'Dynamic Data-Driven Proposal / Invoice Document',
    kind: 'screen',
    category: 'Rich Documents',
    defaultFolder: 'Documents/Reports',
    defaultName: 'CommercialProposalDoc',
    description: 'Data-driven executive A4 document binding live ViewModel state, Computed totals & Collection tables directly into rich document primitives.',
    tags: ['richtext', 'report', 'invoice', 'collection', 'a4'],
    createGraph: (name) => {
      const g = clonePreset('contract_report_builder');
      g.title = name;
      return g;
    }
  },
  {
    id: 'rich_doc_node_graph_kit',
    name: 'Visual Node-Graph Rich Text Primitives',
    kind: 'design',
    category: 'Rich Documents',
    defaultFolder: 'Documents/NodeGraph',
    defaultName: 'NodeGraphRichDoc',
    description: 'Every Rich Text part defined via atomic visual nodes (DocInline, DocListItem, DocTableRow, DocStyle) and nested section sub-programs.',
    tags: ['richtext', 'node-graph', 'doc_inline', 'doc_list_item', 'doc_table_row', 'doc_style'],
    createGraph: (name) => {
      const g = clonePreset('rich_doc_node_graph');
      g.title = name;
      return g;
    }
  },
  {
    id: 'rich_doc_modular_subprograms',
    name: 'Reusable Rich Text Sub-Programs & Conditional Fragments',
    kind: 'design',
    category: 'Rich Documents',
    defaultFolder: 'Documents/Fragments',
    defaultName: 'ModularRichDoc',
    description: 'Composable DocFragment sub-programs (with 2-column layouts & conditional conditionExpr inclusion) + generic SubProgram exporting DocBlock.',
    tags: ['richtext', 'subprogram', 'doc_fragment', 'conditional', 'reusable'],
    createGraph: (name) => {
      const g = clonePreset('rich_doc_subprograms');
      g.title = name;
      return g;
    }
  },
  {
    id: 'doc_primitives_kit',
    name: 'Composable Document Primitives Kit',
    kind: 'design',
    category: 'Rich Documents',
    defaultFolder: 'Documents/Primitives',
    defaultName: 'EditorialBlocksKit',
    description: 'Reusable building blocks (DocSection, DocParagraph, DocTable, DocCallout) wired cleanly into a print-ready RichDocument surface.',
    tags: ['richtext', 'primitives', 'blocks', 'editorial'],
    createGraph: (name) => {
      const rootId = uid('v');
      const docId = uid('v');
      const secId = uid('ds');
      const calId = uid('dc');
      return {
        title: name,
        nodes: [
          {
            id: secId,
            category: 'design',
            kind: 'doc_section',
            name: `${name}Intro`,
            heading: `${name} — Editorial Primer`,
            headingLevel: 2,
            bodyMarkdown: 'Compose rich documents from **Sections**, *Paragraphs*, `Code`, Tables, and Callouts with live preview and instant export.',
            align: 'left',
            columns: 1,
            x: 80,
            y: 60
          },
          {
            id: calId,
            category: 'design',
            kind: 'doc_callout',
            name: `${name}Note`,
            calloutKind: 'info',
            title: 'Reusable Block Primitive',
            body: 'Wire any number of `DocBlock` nodes into `RichDocument.blocks` to assemble complex technical reports.',
            accentHex: '#0ea5e9',
            x: 80,
            y: 230
          },
          { id: rootId, category: 'view', kind: 'container', name: `${name}Root`, tag: 'section', layout: 'col', styleVariant: 'card', x: 380, y: 40 },
          {
            id: docId,
            category: 'view',
            kind: 'rich_document',
            name: `${name}Doc`,
            title: name,
            subtitle: 'Composed from LeanUI Rich Text Primitives',
            author: 'Documentation Desk',
            pageSize: 'fluid',
            docTheme: 'technical',
            editable: true,
            showToolbar: true,
            showOutline: true,
            showWordCount: true,
            showExportBar: true,
            markdownSource: '',
            blocks: [],
            ariaLabel: `${name} Rich Document`,
            x: 680,
            y: 60
          }
        ],
        edges: [
          { id: uid('e'), fromNode: secId, fromPort: 'block', toNode: docId, toPort: 'blocks' },
          { id: uid('e'), fromNode: calId, fromPort: 'block', toNode: docId, toPort: 'blocks' },
          { id: uid('e'), fromNode: rootId, fromPort: 'children', toNode: docId, toPort: 'parent' }
        ]
      };
    }
  },
  {
    id: 'media_audio_dsp',
    name: 'Audio Editor & Multi-Stage DSP Chain',
    kind: 'screen',
    category: 'Audio & Video Media',
    defaultFolder: 'Media/Audio',
    defaultName: 'AudioDspWorkbench',
    description: 'Low-level PCM Audio Synthesizer, Biquad Low-Pass Filter, Delay, Compressor, live FFT Spectrum, WAV Import/Export & Project Save.',
    tags: ['audio', 'dsp', 'wav', 'fft', 'daw'],
    createGraph: (name) => {
      const g = clonePreset('audio_dsp_studio');
      g.title = name;
      return g;
    }
  },
  {
    id: 'media_video_frame_editor',
    name: 'Frame-by-Frame Video & Pixel DSP Editor',
    kind: 'screen',
    category: 'Audio & Video Media',
    defaultFolder: 'Media/Video',
    defaultName: 'VideoFrameWorkbench',
    description: 'Frame-accurate RGBA Video Editor with Exposure/Contrast, Cinema LUT, 3x3 Sharpen/Sobel DSP, Filmstrip, RGB Histogram, Paint & PNG/WebM Export.',
    tags: ['video', 'frame-by-frame', 'dsp', 'webm', 'histogram'],
    createGraph: (name) => {
      const g = clonePreset('video_frame_dsp_studio');
      g.title = name;
      return g;
    }
  },
  {
    id: 'media_av_pipeline',
    name: 'Low-Level Sobel Edge & Chroma-Key Video DSP',
    kind: 'design',
    category: 'Audio & Video Media',
    defaultFolder: 'Media/Pipelines',
    defaultName: 'SobelChromaPipeline',
    description: 'Pure frame-level Video DSP pipeline applying Sobel gradient edge detection & SMPTE color bars inside a compact frame inspector.',
    tags: ['video', 'sobel', 'dsp', 'kernel', 'chroma'],
    createGraph: (name) => {
      const rootId = uid('v');
      const vidId = uid('v');
      const clipId = uid('vc');
      const dspId = uid('vd');
      return {
        title: name,
        nodes: [
          {
            id: clipId,
            category: 'design',
            kind: 'video_clip',
            name: `${name}Bars`,
            sourceKind: 'color_bars',
            widthPx: 320,
            heightPx: 180,
            fps: 24,
            frameCount: 36,
            inFrame: 0,
            outFrame: 35,
            x: 60,
            y: 60
          },
          {
            id: dspId,
            category: 'design',
            kind: 'video_dsp',
            name: `${name}Sobel`,
            dspKind: 'edge_detect',
            amountExpr: '1.6',
            param2Expr: '0',
            bypass: false,
            x: 340,
            y: 60
          },
          { id: rootId, category: 'view', kind: 'container', name: `${name}Root`, tag: 'section', layout: 'col', styleVariant: 'card', x: 640, y: 40 },
          {
            id: vidId,
            category: 'view',
            kind: 'video_editor',
            name: `${name}Editor`,
            title: `${name} — Sobel Edge Frame Inspector`,
            widthPx: 360,
            heightPx: 202,
            fps: 24,
            showFilmstrip: true,
            showHistogram: true,
            allowFramePaint: true,
            allowImport: true,
            allowExport: true,
            ariaLabel: `${name} Frame Editor`,
            x: 940,
            y: 60
          }
        ],
        edges: [
          { id: uid('e'), fromNode: clipId, fromPort: 'out', toNode: dspId, toPort: 'in' },
          { id: uid('e'), fromNode: dspId, fromPort: 'out', toNode: vidId, toPort: 'video' },
          { id: uid('e'), fromNode: rootId, fromPort: 'children', toNode: vidId, toPort: 'parent' }
        ]
      };
    }
  },
  {
    id: 'ribbon_office_shell',
    name: 'Office Word Ribbon Shell',
    kind: 'screen',
    category: 'Office Ribbon',
    defaultFolder: 'Views/Ribbon',
    defaultName: 'WordRibbonWorkbench',
    description: 'Complete Microsoft Word-compatible Ribbon with File Backstage, QAT, Contextual Picture Tab, Styles Gallery, ControlTemplate chrome & ViewModel bindings.',
    tags: ['ribbon', 'office', 'word', 'toolbar', 'backstage'],
    createGraph: (name) => {
      const g = clonePreset('office_ribbon_word');
      g.title = name;
      return g;
    }
  },
  {
    id: 'ribbon_contextual_tab',
    name: 'Office Excel Ribbon & Formula Analytics',
    kind: 'screen',
    category: 'Office Ribbon',
    defaultFolder: 'Views/Ribbon',
    defaultName: 'ExcelRibbonWorkbench',
    description: 'Excel-style green Office Ribbon with AutoSum split button, Number Format combobox, Conditional Styles Gallery & Contextual Chart Design tab.',
    tags: ['ribbon', 'office', 'excel', 'contextual', 'gallery'],
    createGraph: (name) => {
      const g = clonePreset('office_ribbon_spreadsheet');
      g.title = name;
      return g;
    }
  },
  {
    id: 'ribbon_style_gallery',
    name: 'Templated Ribbon Style Gallery',
    kind: 'control_template',
    category: 'Office Ribbon',
    defaultFolder: 'Templates/Ribbon',
    defaultName: 'RibbonStyleGalleryKit',
    description: 'Standalone templated Ribbon shell combining a RibbonTab, Styles RibbonGallery, Toggle buttons, and ControlTemplate chrome.',
    tags: ['ribbon', 'gallery', 'template', 'styles'],
    createGraph: (name) => {
      const rootId = uid('v');
      const ribId = uid('rb');
      const tabId = uid('rt');
      const grpId = uid('rg');
      const galId = uid('rgal');
      const stId = uid('st');
      return {
        title: name,
        nodes: [
          { id: stId, category: 'viewmodel', kind: 'state', name: 'selectedStyle', leanType: 'String', initValue: 'Heading 1', x: 40, y: 80 },
          {
            id: galId,
            category: 'design',
            kind: 'ribbon_gallery',
            name: `${name}Gallery`,
            galleryId: 'gallery_styles',
            title: 'Styles',
            columns: 3,
            itemWidthPx: 82,
            selectedExpr: 'selectedStyle',
            allowExpandPopover: true,
            items: [
              { id: 'Normal', label: 'Normal', category: 'Body', previewText: 'AaBbCc', previewBgHex: '#ffffff', previewFgHex: '#0f172a', previewFontWeight: 'normal', previewFontSizePx: 12, actionExpr: 'selectedStyle = "Normal"' },
              { id: 'Heading 1', label: 'Heading 1', category: 'Headings', previewText: 'AaBbCc', previewBgHex: '#eff6ff', previewFgHex: '#185abd', previewFontWeight: '700', previewFontSizePx: 14, actionExpr: 'selectedStyle = "Heading 1"' },
              { id: 'Emphasis', label: 'Emphasis', category: 'Accent', previewText: 'AaBbCc', previewBgHex: '#eef2ff', previewFgHex: '#4338ca', previewFontWeight: '600', previewFontSizePx: 13, actionExpr: 'selectedStyle = "Emphasis"' }
            ],
            x: 280,
            y: 80
          },
          { id: grpId, category: 'design', kind: 'ribbon_group', name: `${name}Group`, groupId: 'styles', label: 'Styles', showDialogLauncher: true, collapsePriority: 1, x: 540, y: 80 },
          { id: tabId, category: 'design', kind: 'ribbon_tab', name: `${name}HomeTab`, tabId: 'home', label: 'Home', keyTip: 'H', order: 1, x: 780, y: 80 },
          { id: rootId, category: 'view', kind: 'container', name: `${name}Root`, tag: 'section', layout: 'col', styleVariant: 'card', x: 1020, y: 40 },
          {
            id: ribId,
            category: 'view',
            kind: 'ribbon',
            name: `${name}Ribbon`,
            appTitle: name,
            documentTitle: `${name}.docx`,
            accentHex: '#185abd',
            theme: 'office_light',
            layoutMode: 'classic',
            collapsible: true,
            collapsed: false,
            showQat: true,
            qatPosition: 'above',
            showSearch: true,
            showFileBackstage: true,
            fileLabel: 'File',
            backstageItems: [{ id: 'save', label: 'Save', icon: '💾', description: 'Save style template' }],
            showKeyTips: false,
            activeTabId: 'home',
            x: 1020,
            y: 180
          }
        ],
        edges: [
          { id: uid('e'), fromNode: galId, fromPort: 'out', toNode: grpId, toPort: 'items' },
          { id: uid('e'), fromNode: grpId, fromPort: 'out', toNode: tabId, toPort: 'groups' },
          { id: uid('e'), fromNode: tabId, fromPort: 'out', toNode: ribId, toPort: 'tabs' },
          { id: uid('e'), fromNode: rootId, fromPort: 'children', toNode: ribId, toPort: 'parent' }
        ]
      };
    }
  },
  {
    id: 'banded_report_studio',
    name: 'Data-Driven Banded Report & Sub-Report Studio',
    kind: 'screen',
    category: 'Reports, Forms & Office',
    defaultFolder: 'Reports',
    defaultName: 'EnterpriseSalesReport',
    description: 'Full banded report with ReportHeader, GroupHeader, SalesDetail sub-program, inline SVG Charts, reusable SubReport & 1-click PDF/DOCX/XLSX/PPTX export.',
    tags: ['reporting', 'banded', 'charts', 'pdf', 'openxml', 'subprogram'],
    createGraph: (name) => {
      const g = clonePreset('enterprise_reporting_studio');
      g.title = name;
      return g;
    }
  },
  {
    id: 'provable_wizard_form',
    name: 'Provable Multi-Step Wizard Form & Sub-Form',
    kind: 'screen',
    category: 'Reports, Forms & Office',
    defaultFolder: 'Forms',
    defaultName: 'ProvableOnboardingForm',
    description: 'Verified multi-step form with conditional visibility, computed pricing fields, reusable SubProgram Compliance section, Lean 4 bounds & PDF/Word export.',
    tags: ['forms', 'wizard', 'validation', 'provable', 'subprogram', 'pdf'],
    createGraph: (name) => {
      const g = clonePreset('provable_forms_wizard');
      g.title = name;
      return g;
    }
  },
  {
    id: 'office_openxml_suite',
    name: 'Full Office OpenXML Suite (.docx/.xlsx/.pptx/PDF)',
    kind: 'screen',
    category: 'Reports, Forms & Office',
    defaultFolder: 'Office',
    defaultName: 'OfficePublisherSuite',
    description: 'Multi-format Office OpenXML builder with Word sections, live Excel =SUM/=AVERAGE formulas, PowerPoint slides, Vector PDF & OpenXML Package Tree Inspector.',
    tags: ['office', 'docx', 'xlsx', 'pptx', 'pdf', 'openxml', 'formulas'],
    createGraph: (name) => {
      const g = clonePreset('office_suite_publisher');
      g.title = name;
      return g;
    }
  },
  {
    id: 'physics_math_engine',
    name: 'Atomic Math & 2D Physics Engine Studio',
    kind: 'screen',
    category: 'Math & Physics',
    defaultFolder: 'Simulation/Physics',
    defaultName: 'AtomicPhysicsArena',
    description: 'Bottom-up 2D rigid-body physics engine built from atomic MathConst & MathOp vector/trig nodes, PhysicsForce fields, PhysicsBody nodes & PhysicsWorld.',
    tags: ['math', 'physics', 'atomic', 'simulation', 'verlet', 'euler'],
    createGraph: (name) => {
      const g = clonePreset('physics_engine_studio');
      g.title = name;
      return g;
    }
  },
  {
    id: 'atomic_primitives_lab',
    name: 'Bottom-Up Atomic Primitives Lab (3D, Media, Office & UI)',
    kind: 'design',
    category: 'Math & Physics',
    defaultFolder: 'Simulation/Atomic',
    defaultName: 'AtomicPrimitivesLab',
    description: 'Reference showcase uniting atomic MeshVertex3D, ShaderOp3D, AudioOsc, VideoPixelOp, OfficeCell, OfficeRun, FormRule, RibbonCommand & UiAtom nodes.',
    tags: ['atomic', 'primitives', '3d', 'shader', 'audio', 'office', 'forms'],
    createGraph: (name) => {
      const g = clonePreset('atomic_primitives_showcase');
      g.title = name;
      return g;
    }
  },
  {
    id: 'visual_relational_db_schema',
    name: 'Visual Relational Database & Custom SQL Schema Studio',
    kind: 'data',
    category: 'Data',
    defaultFolder: 'Data/Relational',
    defaultName: 'RelationalDbSchema',
    description: 'Visual relational tables (Customers & Orders), FK CASCADE, CHECK constraints, reusable Audit sub-program, Virtual/Local store & SQL init scripts.',
    tags: ['database', 'relational', 'sql', 'postgres', 'sqlite', 'schema', 'virtual'],
    createGraph: (name) => {
      const g = clonePreset('custom_relational_db_studio');
      g.title = name;
      return g;
    }
  },
  {
    id: 'visual_document_nosql_schema',
    name: 'Visual Document / NoSQL Database & Custom Adapter Studio',
    kind: 'data',
    category: 'Data',
    defaultFolder: 'Data/Document',
    defaultName: 'DocumentDbSchema',
    description: 'Visual NoSQL document collections with nested JSON docPaths, TTL/fulltext indexes, Local Browser store & MongoDB/Firestore/DynamoDB init scripts.',
    tags: ['database', 'document', 'nosql', 'mongodb', 'firestore', 'dynamodb', 'local'],
    createGraph: (name) => {
      const g = clonePreset('custom_document_nosql_studio');
      g.title = name;
      return g;
    }
  },
  {
    id: 'atomic_block_factory_module',
    name: 'Universal Atomic Block Factory & Copy-on-Write Clone Lab',
    kind: 'component',
    category: 'Math & Physics',
    defaultFolder: 'Atomic/Factory',
    defaultName: 'AtomicBlockFactory',
    description: 'All 8 newly extracted Tier 0 Atomic Primitives + side-by-side Original Reference vs Copy-on-Write Cloned & Edited complex blocks.',
    tags: ['atomic', 'cow', 'clone', 'prototype', 'factory', '10k-scale'],
    createGraph: (name) => {
      const g = clonePreset('atomic_block_factory_studio');
      g.title = name;
      return g;
    }
  },
  {
    id: 'dcs_control_room_console',
    name: 'Industrial DCS Control Room (4 Mimics, Open/Closed Loops & Historian)',
    kind: 'screen',
    category: 'DCS / SCADA / HMI',
    defaultFolder: 'DCS/ControlRoom',
    defaultName: 'DcsControlRoom',
    description: 'ISA-101 Multi-Mimic DCS Workstation with Closed-Loop Cascade PID, Open-Loop Manual mode, ISA-18.2 Alarms, SIL-3 2oo3 SIS Interlock & Swinging-Door Historian.',
    tags: ['dcs', 'scada', 'hmi', 'pid', 'isa-101', 'isa-18.2', 'historian'],
    createGraph: (name) => {
      const g = clonePreset('dcs_process_plant_studio');
      g.title = name;
      return g;
    }
  },
  {
    id: 'scada_telemetry_historian_view',
    name: 'SCADA Multi-Pen Trend & Swinging-Door Historian Workbench',
    kind: 'screen',
    category: 'DCS / SCADA / HMI',
    defaultFolder: 'SCADA/Telemetry',
    defaultName: 'ScadaTelemetry',
    description: 'High-speed SCADA pumping & filtration console with dedicated multi-pen process trend recorder, SDT compression telemetry & CSV export.',
    tags: ['scada', 'trends', 'historian', 'open-loop', 'closed-loop', 'telemetry'],
    createGraph: (name) => {
      const g = clonePreset('scada_power_water_telemetry');
      g.title = name;
      return g;
    }
  },
  {
    id: 'shader_webgpu_ui_surface',
    name: 'WebGPU / WebGL2 Shader & UI Pipeline Surface (Vertex + Pixel + Math)',
    kind: 'screen',
    category: 'Shaders & WebGPU',
    defaultFolder: 'Shaders/UI',
    defaultName: 'ShaderUiSurface',
    description: 'WGSL-first Vertex & Fragment shader pipeline integrated with Math nodes, live ViewModel uniforms, UI Shader Effects & 6-format transpiler.',
    tags: ['shader', 'wgsl', 'webgpu', 'webgl', 'hlsl', 'msl', 'ui-pipeline'],
    createGraph: (name) => {
      const g = clonePreset('shader_webgpu_ui_pipeline_studio');
      g.title = name;
      return g;
    }
  },
  {
    id: 'shader_compute_physics_module',
    name: 'WebGPU @compute GPGPU Physics Particle Lab (Storage Buffer + Workgroup)',
    kind: 'screen',
    category: 'Shaders & WebGPU',
    defaultFolder: 'Shaders/Compute',
    defaultName: 'GpuComputeLab',
    description: 'Real-time @compute GPGPU particle simulation coupling Math, Physics forces, Float32Array storage buffers & hybrid WebGPU/WebGL2 rendering.',
    tags: ['compute', 'wgsl', 'webgpu', 'physics', 'gpgpu', 'particles'],
    createGraph: (name) => {
      const g = clonePreset('shader_compute_physics_lab');
      g.title = name;
      return g;
    }
  },
  {
    id: 'matrix_engine_workbench',
    name: 'Matrix Engine & WebGPU Linear Algebra / FFT Studio',
    kind: 'screen',
    category: 'Matrix & Dynamic Systems',
    defaultFolder: 'Matrix Engine/Compute',
    defaultName: 'MatrixWorkbench',
    description: 'Full matrix-script .m script interpreter, SIMD-aligned matrices (A\\b, eig, svd, fft), tiled WebGPU @compute GEMM kernel & live Command Window REPL.',
    tags: ['matrix', 'matrix', 'fft', 'webgpu', 'simd', 'linalg'],
    createGraph: (name) => {
      const g = clonePreset('matrix_engine_gpu_studio');
      g.title = name;
      return g;
    }
  },
  {
    id: 'dynsys_control_model',
    name: 'Dynamic Systems Closed-Loop ODE45 Control & GPU Batch Sweep',
    kind: 'screen',
    category: 'Matrix & Dynamic Systems',
    defaultFolder: 'Dynamic Systems/Models',
    defaultName: 'DynSysControlLoop',
    description: 'Continuous/discrete Dynamic Systems model with Step/Gust sources, masked PID Subsystem, 2nd-order Transfer Function, ODE45 solver, GPU Monte-Carlo envelope & Scope.',
    tags: ['dynsys', 'ode45', 'rk4', 'pid', 'bode', 'scope', 'webgpu'],
    createGraph: (name) => {
      const g = clonePreset('dynsys_flight_control_studio');
      g.title = name;
      return g;
    }
  },
  {
    id: 'matrix_gpu_compute_pipeline',
    name: 'Matrix Engine WebGPU Tiled GEMM & Radix-2 FFT Kernel Module',
    kind: 'viewmodel',
    category: 'Matrix & Dynamic Systems',
    defaultFolder: 'Matrix Engine/Kernels',
    defaultName: 'ComputeGpuKernels',
    description: 'Standalone Matrix Engine Workspace + WebGPU @compute WGSL kernels (16×16 tiled GEMM + Radix-2 FFT) with SIMD Float64 fallback.',
    tags: ['matrix', 'webgpu', 'wgsl', 'gemm', 'fft', 'simd'],
    createGraph: (name) => {
      const mId = uid('mat');
      const kId = uid('ker');
      const wsId = uid('ws');
      return {
        title: name,
        nodes: [
          { id: mId, category: 'data', kind: 'matrix_array_atom', name: 'SignalMatrix', varName: 'A', generator: 'magic', rows: 4, cols: 4, valuesLiteral: '', precision: 'f64_simd', gpuArray: true, x: 60, y: 80 },
          { id: kId, category: 'viewmodel', kind: 'compute_gpu_kernel_atom', name: 'TiledGemmKernel', kernelName: 'matrix_gemm_tiled', kernelKind: 'gemm_tiled', workgroupX: 16, workgroupY: 16, tileSize: 16, vectorWidth: 4, precision: 'f32_webgpu', batchCount: 64, x: 360, y: 80 },
          { id: wsId, category: 'data', kind: 'numeric_workspace', name: `${name}Workspace`, workspaceName: 'base', defaultPrecision: 'f64_simd', enableWebGpu: true, enableSimd: true, maxMemoryMb: 512, x: 660, y: 80 }
        ],
        edges: [
          { id: uid('e'), fromNode: mId, fromPort: 'matrix', toNode: kId, toPort: 'data' },
          { id: uid('e'), fromNode: mId, fromPort: 'matrix', toNode: wsId, toPort: 'matrices' },
          { id: uid('e'), fromNode: kId, fromPort: 'kernel', toNode: wsId, toPort: 'kernels' }
        ]
      };
    }
  },
  {
    id: 'vector_design_saas_artboard',
    name: 'Vector Design SaaS Product Artboard & Figma Export',
    kind: 'design',
    category: 'Vector Design & Systems',
    defaultFolder: 'Design/Artboards',
    defaultName: 'SaaSProductDesign',
    description: 'Bidirectionally synced Auto-Layout Vector Design artboard with Light/Dark variables, KPI cards, reusable CTA component, heuristic audit & 1-click Figma export.',
    tags: ['design', 'vector', 'autolayout', 'tokens', 'figma', 'wysiwyg'],
    createGraph: (name) => {
      const g = clonePreset('vector_design_saas_studio');
      g.title = name;
      return g;
    }
  },
  {
    id: 'atomic_design_component_kit',
    name: 'Atomic Design System & Component Variant Kit',
    kind: 'design',
    category: 'Vector Design & Systems',
    defaultFolder: 'Design/Components',
    defaultName: 'DesignComponentKit',
    description: 'Reusable Button/Input master components, O(1) CoW component instances, semantic Light/Dark variables, Heuristic Design Audit & Figma Plugin export.',
    tags: ['design', 'components', 'variants', 'variables', 'figma', 'tokens'],
    createGraph: (name) => {
      const g = clonePreset('design_component_kit_studio');
      g.title = name;
      return g;
    }
  },
  {
    id: 'design_token_variable_collection',
    name: 'Multi-Mode Design Variable Collection (Light / Dark / Compact)',
    kind: 'design',
    category: 'Vector Design & Systems',
    defaultFolder: 'Design/Tokens',
    defaultName: 'SemanticDesignVariables',
    description: 'Standalone multi-mode COLOR & FLOAT variable atoms exporting cleanly to Figma Variables & W3C DTCG .tokens.json.',
    tags: ['design', 'tokens', 'variables', 'dtcg', 'figma'],
    createGraph: (name) => {
      const v1 = uid('dvar');
      const v2 = uid('dvar');
      const pg = uid('dpage');
      return {
        title: name,
        nodes: [
          { id: v1, category: 'design', kind: 'design_variable_atom', name: 'BrandAccent', collectionName: 'Semantic', tokenName: 'color/brand/accent', varType: 'COLOR', lightValue: '#2563eb', darkValue: '#60a5fa', x: 60, y: 80 },
          { id: v2, category: 'design', kind: 'design_variable_atom', name: 'BaseSpacing', collectionName: 'Spacing', tokenName: 'spacing/base', varType: 'FLOAT', lightValue: '16', darkValue: '16', compactValue: '12', x: 60, y: 220 },
          { id: pg, category: 'design', kind: 'design_page', name: `${name}Page`, pageName: name, backgroundColor: '#f1f5f9', activeMode: 'Light', gridSize: 8, enableHeuristics: true, exportFileName: name, x: 380, y: 140 }
        ],
        edges: [
          { id: uid('e'), fromNode: v1, fromPort: 'variable', toNode: pg, toPort: 'variables' },
          { id: uid('e'), fromNode: v2, fromPort: 'variable', toNode: pg, toPort: 'variables' }
        ]
      };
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
    id: 'blank_project',
    name: 'Blank Empty Project',
    category: 'Starter',
    defaultNamespace: 'NewProject',
    color: '#64748b',
    description: 'Empty LeanUI project shell with configurable namespace, accent color, folder layout, and project references — ready to populate item-by-item.',
    folders: ['Views', 'ViewModels'],
    modulesSummary: ['0 starter modules (populate via + New Item)'],
    tags: ['blank', 'empty', 'starter', 'scaffold'],
    create: (solution, projectName, opts) => {
      return addProjectShell(solution, projectName, {
        namespace: opts?.namespace,
        color: opts?.color || '#64748b',
        description: 'Blank project container ready for verified modules',
        folders: ['Views', 'ViewModels'],
        references: opts?.references
      });
    }
  },
  {
    id: 'app_ui',
    name: 'Application UI Project',
    category: 'Core UI & MVVM',
    defaultNamespace: 'AppUI',
    color: '#3b82f6',
    description: 'Standard MVVM app project with Views/, ViewModels/, and Components/ folders.',
    folders: ['Views', 'Views/Dashboards', 'ViewModels', 'Components'],
    modulesSummary: ['HomeView (Screen)', 'MainStoreVM (ViewModel)'],
    tags: ['mvvm', 'views', 'app', 'ui', 'starter'],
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
    category: 'Core UI & MVVM',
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
    category: 'Design & UI Kit',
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
    category: 'Design & UI Kit',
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
    category: 'Formal Proofs',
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
    category: 'Data & Architecture',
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
  },
  {
    id: 'domain_di_layer',
    name: 'Domain, ORM & DI/IoC Services Layer',
    category: 'Data & Architecture',
    defaultNamespace: 'DomainServices',
    color: '#8b5cf6',
    description: 'Clean Architecture backend/client layer with Domain Entities, SQL/EF/Diesel ORM Mappings, Service Contracts, IoC Containers & Mocks.',
    folders: ['Domain/Models', 'Infrastructure/Database', 'Services/DI', 'Tests/Mocks'],
    modulesSummary: ['OrderDomainModel (Domain)', 'OrdersDbMapping (ORM)', 'AccountDiServices (IoC + Mocks)'],
    create: (solution, projectName, opts) => {
      const proj = addProjectShell(solution, projectName, {
        namespace: opts?.namespace,
        color: opts?.color || '#8b5cf6',
        description: 'Domain Models, Database Mappings, IoC Containers & Mock Services',
        folders: ['Domain/Models', 'Infrastructure/Database', 'Services/DI', 'Tests/Mocks'],
        references: opts?.references
      });
      createModuleFromTemplate(solution, proj.id, 'domain_entity_model', `${proj.namespace}Entity`, 'Domain/Models');
      createModuleFromTemplate(solution, proj.id, 'db_orm_repository', `${proj.namespace}DbMap`, 'Infrastructure/Database');
      createModuleFromTemplate(solution, proj.id, 'di_service_container', `${proj.namespace}Container`, 'Services/DI');
      return proj;
    }
  },
  {
    id: 'graphics_engine_layer',
    name: '2D Canvas, DrawingContext & 3D WebGL Engine',
    category: 'Graphics & Shaders',
    defaultNamespace: 'GraphicsEngine',
    color: '#ec4899',
    description: 'Interactive 2D vector drawing canvases, low-level DrawingContext visual renderers, and hardware-accelerated WebGL 3D model scenes.',
    folders: ['Canvas2D', 'DrawingContext', 'Scenes3D'],
    modulesSummary: ['VectorCanvasView (2D)', 'GaugeDrawingContext (Ctx)', 'WebGLSceneView (3D)'],
    create: (solution, projectName, opts) => {
      const proj = addProjectShell(solution, projectName, {
        namespace: opts?.namespace,
        color: opts?.color || '#ec4899',
        description: '2D Vector Canvases, DrawingContext Renderers & 3D WebGL Scenes',
        folders: ['Canvas2D', 'DrawingContext', 'Scenes3D'],
        references: opts?.references
      });
      createModuleFromTemplate(solution, proj.id, 'canvas_2d_drawing', `${proj.namespace}Canvas2D`, 'Canvas2D');
      createModuleFromTemplate(solution, proj.id, 'drawing_context_custom', `${proj.namespace}GaugeCtx`, 'DrawingContext');
      createModuleFromTemplate(solution, proj.id, 'webgl_3d_scene', `${proj.namespace}Scene3D`, 'Scenes3D');
      return proj;
    }
  },
  {
    id: 'document_publishing_layer',
    name: 'Rich Text Documents & Publishing Engine',
    category: 'Docs & Office',
    defaultNamespace: 'DocumentPublishing',
    color: '#0ea5e9',
    description: 'Composable Rich Text Documents, WYSIWYG editors, dynamic data-bound reports, and multi-format HTML/Markdown/Word/PDF exporters.',
    folders: ['Documents/Editor', 'Documents/Reports', 'Documents/Primitives'],
    modulesSummary: ['SpecificationDocument (Editor)', 'CommercialProposalDoc (Report)', 'EditorialBlocksKit (Primitives)'],
    create: (solution, projectName, opts) => {
      const proj = addProjectShell(solution, projectName, {
        namespace: opts?.namespace,
        color: opts?.color || '#0ea5e9',
        description: 'Rich Text Documents, Dynamic Reports & Publishing Primitives',
        folders: ['Documents/Editor', 'Documents/Reports', 'Documents/Primitives'],
        references: opts?.references
      });
      createModuleFromTemplate(solution, proj.id, 'rich_doc_page', `${proj.namespace}Editor`, 'Documents/Editor');
      createModuleFromTemplate(solution, proj.id, 'dynamic_report_doc', `${proj.namespace}Proposal`, 'Documents/Reports');
      createModuleFromTemplate(solution, proj.id, 'doc_primitives_kit', `${proj.namespace}Blocks`, 'Documents/Primitives');
      return proj;
    }
  },
  {
    id: 'media_dsp_layer',
    name: 'Audio & Video Media DSP Stack',
    category: 'Media & DSP',
    defaultNamespace: 'MediaDsp',
    color: '#10b981',
    description: 'Low-level PCM Audio DAW, FFT/Biquad/Delay/Compressor DSP chains, Frame-by-Frame RGBA Video Editor & Kernel DSP.',
    folders: ['Media/Audio', 'Media/Video', 'Media/Pipelines'],
    modulesSummary: ['AudioDspWorkbench (Audio)', 'VideoFrameWorkbench (Video)', 'SobelChromaPipeline (Kernel)'],
    create: (solution, projectName, opts) => {
      const proj = addProjectShell(solution, projectName, {
        namespace: opts?.namespace,
        color: opts?.color || '#10b981',
        description: 'Audio & Video Media Editors, Low-Level DSP & Frame Pipelines',
        folders: ['Media/Audio', 'Media/Video', 'Media/Pipelines'],
        references: opts?.references
      });
      createModuleFromTemplate(solution, proj.id, 'media_audio_dsp', `${proj.namespace}Audio`, 'Media/Audio');
      createModuleFromTemplate(solution, proj.id, 'media_video_frame_editor', `${proj.namespace}Video`, 'Media/Video');
      createModuleFromTemplate(solution, proj.id, 'media_av_pipeline', `${proj.namespace}Sobel`, 'Media/Pipelines');
      return proj;
    }
  },
  {
    id: 'ribbon_office_chrome',
    name: 'Office Ribbon & Templated Command Suite',
    category: 'Docs & Office',
    defaultNamespace: 'OfficeRibbon',
    color: '#185abd',
    description: 'Node-based Microsoft Office Ribbon shells (Word & Excel), Contextual Tab Groups, In-Ribbon Style Galleries & ControlTemplate Chrome.',
    folders: ['Views/Ribbon', 'Templates/Ribbon'],
    modulesSummary: ['WordRibbonWorkbench (Word)', 'ExcelRibbonWorkbench (Excel)', 'RibbonStyleGalleryKit (Template)'],
    create: (solution, projectName, opts) => {
      const proj = addProjectShell(solution, projectName, {
        namespace: opts?.namespace,
        color: opts?.color || '#185abd',
        description: 'Composable Office Ribbon UI Chrome, Contextual Tabs & Style Galleries',
        folders: ['Views/Ribbon', 'Templates/Ribbon'],
        references: opts?.references
      });
      createModuleFromTemplate(solution, proj.id, 'ribbon_office_shell', `${proj.namespace}Word`, 'Views/Ribbon');
      createModuleFromTemplate(solution, proj.id, 'ribbon_contextual_tab', `${proj.namespace}Excel`, 'Views/Ribbon');
      createModuleFromTemplate(solution, proj.id, 'ribbon_style_gallery', `${proj.namespace}Styles`, 'Templates/Ribbon');
      return proj;
    }
  },
  {
    id: 'reporting_forms_office_layer',
    name: 'Reporting, Provable Forms & Office OpenXML Layer',
    category: 'Docs & Office',
    defaultNamespace: 'OfficeReporting',
    color: '#0f766e',
    description: 'Data-driven banded Reports, provable multi-step Wizard Forms, and genuine Word (.docx), Excel (.xlsx), PowerPoint (.pptx) & Vector PDF builders.',
    folders: ['Reports', 'Forms', 'Office'],
    modulesSummary: ['EnterpriseSalesReport (Report)', 'ProvableOnboardingForm (Form)', 'OfficePublisherSuite (Office)'],
    create: (solution, projectName, opts) => {
      const proj = addProjectShell(solution, projectName, {
        namespace: opts?.namespace,
        color: opts?.color || '#0f766e',
        description: 'Composable Banded Reports, Provable Forms & Multi-Format Office OpenXML Builders',
        folders: ['Reports', 'Forms', 'Office'],
        references: opts?.references
      });
      createModuleFromTemplate(solution, proj.id, 'banded_report_studio', `${proj.namespace}Report`, 'Reports');
      createModuleFromTemplate(solution, proj.id, 'provable_wizard_form', `${proj.namespace}Form`, 'Forms');
      createModuleFromTemplate(solution, proj.id, 'office_openxml_suite', `${proj.namespace}Suite`, 'Office');
      return proj;
    }
  },
  {
    id: 'physics_simulation_layer',
    name: 'Atomic Math, Physics & Primitives Simulation Layer',
    category: 'Math & Simulation',
    defaultNamespace: 'PhysicsSim',
    color: '#f97316',
    description: 'Bottom-up Atomic Math graphs, 2D Verlet/Euler Physics Engines, and cross-domain atomic primitives (3D vertices, shaders, audio oscillators, cells & rules).',
    folders: ['Simulation/Physics', 'Simulation/Atomic'],
    modulesSummary: ['AtomicPhysicsArena (Physics)', 'AtomicPrimitivesLab (Atoms)'],
    create: (solution, projectName, opts) => {
      const proj = addProjectShell(solution, projectName, {
        namespace: opts?.namespace,
        color: opts?.color || '#f97316',
        description: 'Atomic Math Operators, 2D Physics Simulation & Cross-Domain Atomic Primitives',
        folders: ['Simulation/Physics', 'Simulation/Atomic'],
        references: opts?.references
      });
      createModuleFromTemplate(solution, proj.id, 'physics_math_engine', `${proj.namespace}Arena`, 'Simulation/Physics');
      createModuleFromTemplate(solution, proj.id, 'atomic_primitives_lab', `${proj.namespace}Atoms`, 'Simulation/Atomic');
      return proj;
    }
  },
  {
    id: 'custom_data_platform_layer',
    name: 'Custom Data Sources, Relational & Document DB Layer',
    category: 'Data & Architecture',
    defaultNamespace: 'DataPlatform',
    color: '#0f766e',
    description: 'Visual relational & document database schemas, extensible custom data source drivers, virtual/local stores & multi-engine DB init migrations.',
    folders: ['Data/Relational', 'Data/Document'],
    modulesSummary: ['RelationalDbSchema (SQL)', 'DocumentDbSchema (NoSQL)'],
    create: (solution, projectName, opts) => {
      const proj = addProjectShell(solution, projectName, {
        namespace: opts?.namespace,
        color: opts?.color || '#0f766e',
        description: 'Extensible Custom Data Sources, Relational SQL & Document NoSQL Schemas',
        folders: ['Data/Relational', 'Data/Document'],
        references: opts?.references
      });
      createModuleFromTemplate(solution, proj.id, 'visual_relational_db_schema', `${proj.namespace}Relational`, 'Data/Relational');
      createModuleFromTemplate(solution, proj.id, 'visual_document_nosql_schema', `${proj.namespace}Document`, 'Data/Document');
      return proj;
    }
  },
  {
    id: 'dcs_scada_control_layer',
    name: 'Industrial DCS / SCADA / HMI Control Systems Layer',
    category: 'Industrial DCS',
    defaultNamespace: 'PlantDcs',
    color: '#0ea5e9',
    description: 'Open/Closed PID control loops, ISA-101 multi-mimic HMI consoles, ISA-18.2 alarms, SIS interlocks & Swinging-Door process historian.',
    folders: ['DCS/ControlRoom', 'SCADA/Telemetry'],
    modulesSummary: ['DcsControlRoom (4 Mimics + Cascade PID)', 'ScadaTelemetry (Trends + Historian)'],
    create: (solution, projectName, opts) => {
      const proj = addProjectShell(solution, projectName, {
        namespace: opts?.namespace,
        color: opts?.color || '#0ea5e9',
        description: 'Industrial DCS / SCADA Control Loops, ISA-101 Mimics & Historian',
        folders: ['DCS/ControlRoom', 'SCADA/Telemetry'],
        references: opts?.references
      });
      createModuleFromTemplate(solution, proj.id, 'dcs_control_room_console', `${proj.namespace}ControlRoom`, 'DCS/ControlRoom');
      createModuleFromTemplate(solution, proj.id, 'scada_telemetry_historian_view', `${proj.namespace}Telemetry`, 'SCADA/Telemetry');
      return proj;
    }
  },
  {
    id: 'gpu_shader_ui_pipeline_layer',
    name: 'WebGPU / WebGL2 Shaders, Compute & UI Effects Layer',
    category: 'Graphics & Shaders',
    defaultNamespace: 'GpuShaders',
    color: '#a855f7',
    description: 'WGSL-first Vertex, Pixel/Fragment & Compute shader pipelines integrated with Math, Physics, and GPU-accelerated UI controls.',
    folders: ['Shaders/UI', 'Shaders/Compute'],
    modulesSummary: ['ShaderUiSurface (Vertex/Pixel + UI FX)', 'GpuComputeLab (@compute + Physics)'],
    create: (solution, projectName, opts) => {
      const proj = addProjectShell(solution, projectName, {
        namespace: opts?.namespace,
        color: opts?.color || '#a855f7',
        description: 'WebGPU WGSL Shaders, Compute Kernels & UI Pipeline Effects',
        folders: ['Shaders/UI', 'Shaders/Compute'],
        references: opts?.references
      });
      createModuleFromTemplate(solution, proj.id, 'shader_webgpu_ui_surface', `${proj.namespace}UiSurface`, 'Shaders/UI');
      createModuleFromTemplate(solution, proj.id, 'shader_compute_physics_module', `${proj.namespace}ComputeLab`, 'Shaders/Compute');
      return proj;
    }
  },
  {
    id: 'matrix_dynsys_compute_layer',
    name: 'Matrix Engine, Dynamic Systems & WebGPU Compute Layer',
    category: 'Math & Simulation',
    defaultNamespace: 'MatrixDynSys',
    color: '#0ea5e9',
    description: 'Hardware-accelerated matrix-script .m engine (WebGPU GEMM + SIMD Linear Algebra & FFT) paired with Dynamic Systems ODE45 closed-loop control models & scopes.',
    folders: ['Matrix Engine/Compute', 'Dynamic Systems/Models', 'Matrix Engine/Kernels'],
    modulesSummary: ['MatrixWorkbench (REPL + FFT + GPU GEMM)', 'DynSysControlLoop (ODE45 + Scope)', 'ComputeGpuKernels (WGSL)'],
    tags: ['matrix', 'dynsys', 'webgpu', 'simd', 'ode45', 'fft'],
    create: (solution, projectName, opts) => {
      const proj = addProjectShell(solution, projectName, {
        namespace: opts?.namespace,
        color: opts?.color || '#0ea5e9',
        description: 'Matrix Engine, Dynamic Systems Control Models & WebGPU/SIMD Compute Kernels',
        folders: ['Matrix Engine/Compute', 'Dynamic Systems/Models', 'Matrix Engine/Kernels'],
        references: opts?.references
      });
      createModuleFromTemplate(solution, proj.id, 'matrix_engine_workbench', `${proj.namespace}Workbench`, 'Matrix Engine/Compute');
      createModuleFromTemplate(solution, proj.id, 'dynsys_control_model', `${proj.namespace}ControlLoop`, 'Dynamic Systems/Models');
      createModuleFromTemplate(solution, proj.id, 'matrix_gpu_compute_pipeline', `${proj.namespace}Kernels`, 'Matrix Engine/Kernels');
      return proj;
    }
  },
  {
    id: 'vector_design_system_layer',
    name: 'Vector Design, Auto-Layout & Figma Export Layer',
    category: 'Design & UI',
    defaultNamespace: 'VectorDesign',
    color: '#6366f1',
    description: 'Bidirectional WYSIWYG Vector Design Artboards, Atomic Component Variant Kit, Multi-Mode Variables, Heuristic Audit & 1-Click Figma Export.',
    folders: ['Design/Artboards', 'Design/Components', 'Design/Tokens'],
    modulesSummary: ['SaaSProductDesign (Auto-Layout Artboard)', 'DesignComponentKit (Master Variants)', 'SemanticDesignVariables (Light/Dark)'],
    tags: ['design', 'vector', 'autolayout', 'components', 'tokens', 'figma'],
    create: (solution, projectName, opts) => {
      const proj = addProjectShell(solution, projectName, {
        namespace: opts?.namespace,
        color: opts?.color || '#6366f1',
        description: 'Vector Design Artboards, Atomic Components, Design Variables & Figma Export',
        folders: ['Design/Artboards', 'Design/Components', 'Design/Tokens'],
        references: opts?.references
      });
      createModuleFromTemplate(solution, proj.id, 'vector_design_saas_artboard', `${proj.namespace}SaaSArtboard`, 'Design/Artboards');
      createModuleFromTemplate(solution, proj.id, 'atomic_design_component_kit', `${proj.namespace}ComponentKit`, 'Design/Components');
      createModuleFromTemplate(solution, proj.id, 'design_token_variable_collection', `${proj.namespace}Tokens`, 'Design/Tokens');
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
  options?: ProjectTemplateCreateOptions
): LeanUIProject {
  const tpl = getProjectTemplateById(templateId) ?? PROJECT_TEMPLATES[0];
  let proj: LeanUIProject;
  if (options?.includeStarterModules === false) {
    proj = addProjectShell(solution, projectName, {
      namespace: options.namespace,
      color: options.color || tpl.color,
      description: tpl.description,
      folders: [...tpl.folders],
      references: options.references
    });
  } else {
    proj = tpl.create(solution, projectName, options);
  }
  if (options?.extraFolders?.length) {
    if (!proj.folders) proj.folders = [];
    for (const raw of options.extraFolders) {
      const norm = normalizeFolderPath(raw, '');
      if (norm && !proj.folders.includes(norm)) {
        proj.folders.push(norm);
      }
    }
    proj.folders.sort((a, b) => a.localeCompare(b));
  }
  return proj;
}

/* =========================================================================
 * TURNKEY SOLUTION TEMPLATES (Including Blank Solution)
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

/** Create a true empty Blank Solution (0 projects, 0 modules) ready for incremental assembly. */
export function createBlankSolution(name = 'BlankSolution', description?: string): LeanUISolution {
  return createBlankSolutionShell(name, description || 'Blank LeanUI Solution (0 projects)');
}

export const SOLUTION_TEMPLATES: SolutionTemplateMeta[] = [
  {
    id: 'blank_empty',
    name: 'Blank Solution',
    category: 'Starter',
    badge: '0 Projects · Empty Workspace',
    description: 'Empty solution container with zero initial projects or open documents. Build your architecture from scratch by adding Projects, Folders, and verified Items via the wizards.',
    projectsSummary: ['Empty Solution (0 projects — add via + New Project)'],
    tags: ['blank', 'empty', 'scratch', 'clean', 'workspace'],
    create: (name, description) => {
      return createBlankSolution(name, description || 'Empty LeanUI Solution container');
    }
  },
  {
    id: 'blank',
    name: 'Starter Verified Solution',
    category: 'Starter',
    badge: '1 Project · Scratchpad Ready',
    description: 'Clean minimal starter solution with organized Views/, ViewModels/, Templates/, and Proofs/ folders, HomeView + HomeStoreVM, and a pre-wired Responsive Scratchpad board.',
    projectsSummary: ['App (Views, ViewModels, Templates, Proofs)', 'Starter Responsive Trio Scratchpad Board'],
    tags: ['starter', 'minimal', 'mvvm', 'scratchpad'],
    create: (name, description) => {
      const sln = createBlankSolutionShell(name, description || 'Minimal formally verified LeanUI solution');
      const app = addProjectShell(sln, 'App', {
        namespace: 'App',
        color: '#3b82f6',
        description: 'Main application project',
        folders: ['Views', 'ViewModels', 'Templates', 'Proofs']
      });
      const home = createModuleFromTemplate(sln, app.id, 'blank_screen', 'HomeView', 'Views');
      const vm = createModuleFromTemplate(sln, app.id, 'state_store_vm', 'HomeStoreVM', 'ViewModels');
      if (vm && home) {
        addWorkflowLink(sln, {
          fromModuleId: vm.id,
          fromPort: 'hasFunds',
          toModuleId: home.id,
          toPort: 'import_in',
          kind: 'dependency',
          label: 'HomeStoreVM → HomeView'
        });
      }
      sln.activeModuleId = home?.id ?? '';
      sln.entryModuleId = home?.id ?? '';
      sln.scratchpads = [createScratchpadBoardFromTemplate(sln, 'responsive_trio', home?.id, 'HomeView Responsive Trio')];
      return sln;
    }
  },
  {
    id: 'mvvm_app',
    name: 'MVVM Multi-Layer Application',
    category: 'Architecture',
    badge: '3 Projects · 10 Views/VMs',
    description: 'Clean 3-tier architecture separating Core ViewModels/FSMs, ControlTemplates UI Kit, and 4 interconnected Screen Views with 10 typed Flow wires & 2 Scratchpad test suites.',
    projectsSummary: [
      'AppCore (CoreStore, AuthSessionVM, OrderWorkflow)',
      'AppUIKit (Templates, ActionButton, ScoreWidget)',
      'AppScreens (OverviewDashboard, SettingsForm, InventoryConsole, TaskQueueView)'
    ],
    create: (name, description) => {
      const sln = createBlankSolutionShell(name, description || 'Multi-layer MVVM formally verified application');
      const core = createProjectFromTemplate(sln, 'viewmodel_lib', 'AppCore', { namespace: 'Core', color: '#8b5cf6' });
      const authVm = createModuleFromTemplate(sln, core.id, 'state_store_vm', 'AuthSessionVM', 'Stores');
      const uikit = createProjectFromTemplate(sln, 'control_templates_lib', 'AppUIKit', {
        namespace: 'UIKit',
        color: '#d946ef',
        references: [core.id]
      });
      const screens = addProjectShell(sln, 'AppScreens', {
        namespace: 'Screens',
        color: '#3b82f6',
        description: 'Application screens and interactive flows',
        folders: ['Views/Dashboards', 'Views/Forms', 'Views/Operations'],
        references: [core.id, uikit.id]
      });
      const dash = createModuleFromTemplate(sln, screens.id, 'dashboard_screen', 'OverviewDashboard', 'Views/Dashboards');
      const form = createModuleFromTemplate(sln, screens.id, 'crud_form_screen', 'SettingsForm', 'Views/Forms');
      const inv = createModuleFromTemplate(sln, screens.id, 'master_detail_screen', 'InventoryConsole', 'Views/Operations');
      const tasks = createModuleFromTemplate(sln, screens.id, 'collection_vm', 'TaskQueueView', 'Views/Operations');

      const coreStore = core.modules[0];
      const coreFlow = core.modules[1];
      const uiTpl = uikit.modules[0];
      const uiBtn = uikit.modules[1];
      const uiWidget = uikit.modules[2];

      if (dash && form) {
        addWorkflowLink(sln, { fromModuleId: dash.id, fromPort: 'AddLoad', toModuleId: form.id, toPort: 'Submit', kind: 'navigate', label: 'Configure Limits →', transition: 'slide' });
      }
      if (coreStore && dash) {
        addWorkflowLink(sln, { fromModuleId: coreStore.id, fromPort: 'hasFunds', toModuleId: dash.id, toPort: 'import_in', kind: 'dependency', label: 'CoreStore → Dashboard' });
      }
      if (authVm && dash) {
        addWorkflowLink(sln, { fromModuleId: authVm.id, fromPort: 'hasFunds', toModuleId: dash.id, toPort: 'import_in', kind: 'dependency', label: 'AuthSession → Dashboard' });
      }
      if (authVm && form) {
        addWorkflowLink(sln, { fromModuleId: authVm.id, fromPort: 'balance', toModuleId: form.id, toPort: 'import_in', kind: 'dependency', label: 'AuthSession → Settings' });
      }
      if (uiTpl && dash) {
        addWorkflowLink(sln, { fromModuleId: uiTpl.id, fromPort: 'output', toModuleId: dash.id, toPort: 'import_in', kind: 'dependency', label: 'Templates → Dashboard' });
      }
      if (uiBtn && form) {
        addWorkflowLink(sln, { fromModuleId: uiBtn.id, fromPort: 'output', toModuleId: form.id, toPort: 'import_in', kind: 'dependency', label: 'ActionButton → Form' });
      }
      if (uiWidget && inv) {
        addWorkflowLink(sln, { fromModuleId: uiWidget.id, fromPort: 'score', toModuleId: inv.id, toPort: 'import_in', kind: 'dependency', label: 'ScoreWidget → Inventory' });
      }
      if (dash && inv) {
        addWorkflowLink(sln, { fromModuleId: dash.id, fromPort: 'CoolDown', toModuleId: inv.id, toPort: 'input', kind: 'navigate', label: 'Inspect Inventory →', transition: 'fade' });
      }
      if (form && tasks) {
        addWorkflowLink(sln, { fromModuleId: form.id, fromPort: 'Submit', toModuleId: tasks.id, toPort: 'AddTask', kind: 'event', label: 'Settings Saved → Queue Task' });
      }
      if (inv && coreFlow) {
        addWorkflowLink(sln, { fromModuleId: inv.id, fromPort: 'RestockSample', toModuleId: coreFlow.id, toPort: 'input', kind: 'navigate', label: 'Restock → Order FSM', transition: 'slide' });
      }
      if (coreFlow && tasks) {
        addWorkflowLink(sln, { fromModuleId: coreFlow.id, fromPort: 'output', toModuleId: tasks.id, toPort: 'AddTask', kind: 'event', label: 'Order FSM → Fulfill Task' });
      }

      sln.activeModuleId = dash?.id ?? coreStore?.id ?? '';
      sln.entryModuleId = dash?.id ?? '';
      sln.scratchpads = [
        createScratchpadBoardFromTemplate(sln, 'connected_flow_harness', dash?.id, 'MVVM Connected Flow Harness'),
        createScratchpadBoardFromTemplate(sln, 'form_validation_matrix', form?.id, 'SettingsForm Validation Matrix')
      ];
      return sln;
    }
  },
  {
    id: 'design_system',
    name: 'Verified Design System & Templates',
    category: 'Design System',
    badge: '3 Projects · 6 Views/Templates',
    description: 'WCAG AA/AAA Style Tokens, Light/Dark ICU Resource Dictionaries, multi-root ControlTemplates, and live showcase screens wired in Flow & Scratchpad.',
    projectsSummary: [
      'DesignTokens (WCAG Styles + i18n)',
      'ControlKit (Multi-Root Templates + Buttons + Widgets)',
      'DesignShowcase (Live Dashboard + Form Preview Screens)'
    ],
    create: (name, description) => {
      const sln = createBlankSolutionShell(name, description || 'WCAG-verified Design System & Control Templates Suite');
      const tokens = createProjectFromTemplate(sln, 'design_system_lib', 'DesignTokens', { namespace: 'Tokens', color: '#e11d48' });
      const kit = createProjectFromTemplate(sln, 'control_templates_lib', 'ControlKit', {
        namespace: 'Controls',
        color: '#d946ef',
        references: [tokens.id]
      });
      const showcase = addProjectShell(sln, 'DesignShowcase', {
        namespace: 'Showcase',
        color: '#3b82f6',
        description: 'Live interactive showcase views consuming DesignTokens & ControlKit',
        folders: ['Screens'],
        references: [tokens.id, kit.id]
      });
      const dash = createModuleFromTemplate(sln, showcase.id, 'dashboard_screen', 'TokensGalleryDashboard', 'Screens');
      const form = createModuleFromTemplate(sln, showcase.id, 'crud_form_screen', 'AccessibleFormShowcase', 'Screens');

      const tokMod = tokens.modules[0];
      if (tokMod) {
        for (const km of kit.modules) {
          addWorkflowLink(sln, { fromModuleId: tokMod.id, fromPort: 'output', toModuleId: km.id, toPort: 'import_in', kind: 'dependency', label: `WCAG Tokens → ${km.name}` });
        }
      }
      if (kit.modules[0] && dash) {
        addWorkflowLink(sln, { fromModuleId: kit.modules[0].id, fromPort: 'output', toModuleId: dash.id, toPort: 'import_in', kind: 'dependency', label: 'Templates → Gallery' });
      }
      if (kit.modules[1] && form) {
        addWorkflowLink(sln, { fromModuleId: kit.modules[1].id, fromPort: 'output', toModuleId: form.id, toPort: 'import_in', kind: 'dependency', label: 'ActionButton → Form' });
      }
      if (dash && form) {
        addWorkflowLink(sln, { fromModuleId: dash.id, fromPort: 'AddLoad', toModuleId: form.id, toPort: 'input', kind: 'navigate', label: 'Inspect Form Controls →', transition: 'fade' });
      }

      sln.activeModuleId = kit.modules[0]?.id ?? tokMod?.id ?? '';
      sln.entryModuleId = dash?.id ?? kit.modules[0]?.id ?? '';
      sln.scratchpads = [
        createScratchpadBoardFromTemplate(sln, 'responsive_trio', dash?.id, 'Design System Responsive Trio'),
        createScratchpadBoardFromTemplate(sln, 'ab_comparison', kit.modules[2]?.id ?? dash?.id, 'ScoreWidget A/B State Comparison')
      ];
      return sln;
    }
  },
  {
    id: 'lean_proof_lab',
    name: 'Lean 4 Formal Verification Lab',
    category: 'Formal Proofs',
    badge: '2 Projects · 6 Proved Modules',
    description: 'Author inductive types, pure Lean defs, tactic proofs, Hoare triples, multi-rule Validators, and verified State Machines wired to live verification dashboards.',
    projectsSummary: [
      'FormalSpecs (Lean Types, Defs, Theorems, Hoare Rules)',
      'VerifiedEngines (DomainStore, OrderWorkflow FSM, ProofMonitorDashboard, SafetyProbeView)'
    ],
    create: (name, description) => {
      const sln = createBlankSolutionShell(name, description || 'Formal Verification & Lean 4 Proof Workbench');
      const specs = createProjectFromTemplate(sln, 'proofs_lib', 'FormalSpecs', { namespace: 'Specs', color: '#10b981' });
      const engines = createProjectFromTemplate(sln, 'viewmodel_lib', 'VerifiedEngines', {
        namespace: 'Engines',
        color: '#f59e0b',
        references: [specs.id]
      });
      const monitor = createModuleFromTemplate(sln, engines.id, 'dashboard_screen', 'ProofMonitorDashboard', 'Views');
      const probe = createModuleFromTemplate(sln, engines.id, 'blank_screen', 'SafetyProbeView', 'Views');

      const thms = specs.modules[0];
      const hoare = specs.modules[1];
      const store = engines.modules[0];
      const fsm = engines.modules[1];

      if (thms && fsm) {
        addWorkflowLink(sln, { fromModuleId: thms.id, fromPort: 'output', toModuleId: fsm.id, toPort: 'import_in', kind: 'dependency', label: 'Lean Theorems → FSM' });
      }
      if (hoare && store) {
        addWorkflowLink(sln, { fromModuleId: hoare.id, fromPort: 'level', toModuleId: store.id, toPort: 'import_in', kind: 'dependency', label: 'Hoare Safety → Store' });
      }
      if (store && monitor) {
        addWorkflowLink(sln, { fromModuleId: store.id, fromPort: 'balance', toModuleId: monitor.id, toPort: 'import_in', kind: 'state_sync', label: 'Store Balance → Monitor' });
      }
      if (monitor && fsm) {
        addWorkflowLink(sln, { fromModuleId: monitor.id, fromPort: 'AddLoad', toModuleId: fsm.id, toPort: 'input', kind: 'navigate', label: 'Verify Order Workflow →', transition: 'slide' });
      }
      if (monitor && probe) {
        addWorkflowLink(sln, { fromModuleId: monitor.id, fromPort: 'CoolDown', toModuleId: probe.id, toPort: 'input', kind: 'navigate', label: 'Open Safety Probe →', transition: 'fade' });
      }

      sln.activeModuleId = thms?.id ?? store?.id ?? '';
      sln.entryModuleId = monitor?.id ?? thms?.id ?? '';
      sln.scratchpads = [
        createScratchpadBoardFromTemplate(sln, 'boundary_stress', hoare?.id ?? probe?.id, 'Hoare & Invariant Boundary Stress Lab'),
        createScratchpadBoardFromTemplate(sln, 'connected_flow_harness', monitor?.id, 'Verified Proof Flow Harness')
      ];
      return sln;
    }
  },
  {
    id: 'data_workbench',
    name: 'Data-Driven App Suite',
    category: 'Data & Cloud',
    badge: '2 Projects · 7 Data Views',
    description: 'Relational MS Access / SQL tables with Foreign Keys & JOIN queries, live REST feeds, and interconnected KPI & Operations Dashboards with live test suites.',
    projectsSummary: [
      'DataConnectors (Orders DB + Live Feed)',
      'Dashboards (ExecutiveKPIs, OrdersExplorer, FeedMonitor, Home, StoreVM)'
    ],
    create: (name, description) => {
      const sln = createBlankSolutionShell(name, description || 'Data Connectors, Relational Queries & Dashboard Suite');
      const data = createProjectFromTemplate(sln, 'data_layer_lib', 'DataConnectors', { namespace: 'Data', color: '#f97316' });
      const ui = createProjectFromTemplate(sln, 'app_ui', 'Dashboards', {
        namespace: 'Dashboards',
        color: '#06b6d4',
        references: [data.id]
      });
      const dash = createModuleFromTemplate(sln, ui.id, 'dashboard_screen', 'ExecutiveKPIs', 'Views/Dashboards');
      const ordersView = createModuleFromTemplate(sln, ui.id, 'master_detail_screen', 'OrdersExplorer', 'Views/Dashboards');
      const alertForm = createModuleFromTemplate(sln, ui.id, 'crud_form_screen', 'AlertThresholdForm', 'Views/Forms');

      const ordersDb = data.modules[0];
      const liveFeed = data.modules[1];
      const homeView = ui.modules[0];
      const storeVm = ui.modules[1];

      if (ordersDb && ordersView) {
        addWorkflowLink(sln, { fromModuleId: ordersDb.id, fromPort: 'output', toModuleId: ordersView.id, toPort: 'import_in', kind: 'dependency', label: 'SQL JOIN → OrdersExplorer' });
      }
      if (liveFeed && dash) {
        addWorkflowLink(sln, { fromModuleId: liveFeed.id, fromPort: 'output', toModuleId: dash.id, toPort: 'import_in', kind: 'dependency', label: 'REST Feed → ExecutiveKPIs' });
      }
      if (storeVm && dash) {
        addWorkflowLink(sln, { fromModuleId: storeVm.id, fromPort: 'hasFunds', toModuleId: dash.id, toPort: 'import_in', kind: 'dependency', label: 'DashboardsStore → KPIs' });
      }
      if (dash && ordersView) {
        addWorkflowLink(sln, { fromModuleId: dash.id, fromPort: 'AddLoad', toModuleId: ordersView.id, toPort: 'input', kind: 'navigate', label: 'Drill into Orders →', transition: 'slide' });
      }
      if (dash && alertForm) {
        addWorkflowLink(sln, { fromModuleId: dash.id, fromPort: 'CoolDown', toModuleId: alertForm.id, toPort: 'input', kind: 'navigate', label: 'Configure Alerts →', transition: 'modal' });
      }
      if (homeView && dash) {
        addWorkflowLink(sln, { fromModuleId: homeView.id, fromPort: 'Increment', toModuleId: dash.id, toPort: 'input', kind: 'navigate', label: 'Open Executive KPIs →', transition: 'fade' });
      }

      sln.activeModuleId = dash?.id ?? ordersDb?.id ?? '';
      sln.entryModuleId = homeView?.id ?? dash?.id ?? '';
      sln.scratchpads = [
        createScratchpadBoardFromTemplate(sln, 'connected_flow_harness', dash?.id, 'Data & KPI Connected Harness'),
        createScratchpadBoardFromTemplate(sln, 'boundary_stress', dash?.id, 'CPU Load Boundary Stress Test')
      ];
      return sln;
    }
  },
  {
    id: 'enterprise_connected_app',
    name: 'Connected Multi-View SaaS Showcase (18 Views & VMs)',
    category: 'Architecture',
    badge: '4 Projects · 18 Views/VMs · 25+ Wires',
    description:
      'Flagship showcase demonstrating how 18 Views, Shared ViewModels, Design Templates, Workflows & Data Stores cleanly connect across 4 architectural layers in Flow, Multi-View, Prototype & Scratchpad.',
    projectsSummary: [
      'SharedViewModels (AuthSessionVM, BillingLedgerVM, TenantQuotaVM, TaskBacklogVM)',
      'DesignSystemKit (BrandTokens, VerifiedCards, ActionButton, KpiScoreWidget)',
      'DomainWorkflows (OrderPipelineFSM, PricingProofs, OrdersSQL, LiveTelemetryFeed)',
      'ApplicationViews (LaunchpadHome, OperationsDashboard, CheckoutCart, CustomerOnboarding, InventoryOps, AdminSettings)'
    ],
    create: (name, description) => {
      const sln = createBlankSolutionShell(
        name || 'Connected Multi-View SaaS Showcase',
        description || '18 deeply connected Views & ViewModels across 4 clean architectural tiers with 25+ Flow wires and 3 Scratchpad Testing Suites.'
      );

      // Layer 1: Shared ViewModels (4)
      const pVm = addProjectShell(sln, 'SharedViewModels', {
        namespace: 'VM',
        color: '#8b5cf6',
        description: '4 shared domain ViewModel stores driving multiple views simultaneously',
        folders: ['Identity', 'Commerce', 'Operations']
      });
      const vmAuth = createModuleFromTemplate(sln, pVm.id, 'state_store_vm', 'AuthSessionVM', 'Identity')!;
      const vmBilling = createModuleFromTemplate(sln, pVm.id, 'state_store_vm', 'BillingLedgerVM', 'Commerce')!;
      const vmQuota = createModuleFromTemplate(sln, pVm.id, 'state_store_vm', 'TenantQuotaVM', 'Operations')!;
      const vmBacklog = createModuleFromTemplate(sln, pVm.id, 'collection_vm', 'TaskBacklogVM', 'Operations')!;

      // Layer 2: Design System & Control Templates (4)
      const pUi = addProjectShell(sln, 'DesignSystemKit', {
        namespace: 'UIKit',
        color: '#d946ef',
        description: 'WCAG AA/AAA style tokens, multi-root templates, and reusable widgets',
        folders: ['Tokens', 'Templates', 'Components'],
        references: [pVm.id]
      });
      const uiTokens = createModuleFromTemplate(sln, pUi.id, 'style_resource_system', 'BrandTokens', 'Tokens')!;
      const uiCards = createModuleFromTemplate(sln, pUi.id, 'verified_control_template', 'VerifiedCards', 'Templates')!;
      const uiBtn = createModuleFromTemplate(sln, pUi.id, 'interactive_button_template', 'ActionButton', 'Templates')!;
      const uiScore = createModuleFromTemplate(sln, pUi.id, 'reusable_widget', 'KpiScoreWidget', 'Components')!;

      // Layer 3: Domain Workflows, Data & Proofs (4)
      const pDom = addProjectShell(sln, 'DomainWorkflows', {
        namespace: 'Domain',
        color: '#10b981',
        description: 'Formal Lean 4 proofs, Order FSM validator, SQL JOIN DB & live REST feed',
        folders: ['Proofs', 'Workflows', 'Data'],
        references: [pVm.id]
      });
      const domProofs = createModuleFromTemplate(sln, pDom.id, 'hoare_rules_module', 'PricingSafetyProofs', 'Proofs')!;
      const domFsm = createModuleFromTemplate(sln, pDom.id, 'fsm_validator_workflow', 'OrderPipelineFSM', 'Workflows')!;
      const domSql = createModuleFromTemplate(sln, pDom.id, 'relational_data_module', 'OrdersSQL', 'Data')!;
      const domFeed = createModuleFromGraph(sln, pDom.id, 'LiveTelemetryFeed', 'data', 'Data', clonePreset('hacker_news'), {
        description: 'Live REST telemetry feed',
        tags: ['data', 'rest']
      })!;

      // Layer 4: Application Interactive Screens (6)
      const pApp = addProjectShell(sln, 'ApplicationViews', {
        namespace: 'App',
        color: '#06b6d4',
        description: '6 user-facing interactive views wired end-to-end across the SaaS journey',
        folders: ['Home', 'Dashboards', 'Commerce', 'Admin'],
        references: [pVm.id, pUi.id, pDom.id]
      });
      const vHome = createModuleFromTemplate(sln, pApp.id, 'blank_screen', 'LaunchpadHome', 'Home')!;
      const vOps = createModuleFromTemplate(sln, pApp.id, 'dashboard_screen', 'OperationsDashboard', 'Dashboards')!;
      const vCart = createModuleFromGraph(sln, pApp.id, 'CheckoutCart', 'screen', 'Commerce', clonePreset('cart'), {
        description: 'Verified reactive checkout cart',
        tags: ['commerce', 'screen']
      })!;
      const vOnboard = createModuleFromTemplate(sln, pApp.id, 'crud_form_screen', 'CustomerOnboarding', 'Commerce')!;
      const vInv = createModuleFromTemplate(sln, pApp.id, 'master_detail_screen', 'InventoryOps', 'Dashboards')!;
      const vAdmin = createModuleFromTemplate(sln, pApp.id, 'dashboard_screen', 'AdminSettings', 'Admin')!;

      // Wire 26 typed Flow connections across all 4 tiers (0 broken ports!)
      const link = (
        from: LeanUIModule,
        fromPort: string,
        to: LeanUIModule,
        toPort: string,
        kind: 'navigate' | 'event' | 'state_sync' | 'dependency',
        label: string,
        transition?: 'none' | 'fade' | 'slide' | 'modal'
      ) => {
        addWorkflowLink(sln, {
          fromModuleId: from.id,
          fromPort,
          toModuleId: to.id,
          toPort,
          kind,
          label,
          ...(transition ? { transition } : {})
        });
      };

      // Shared ViewModel dependencies & state syncs
      link(vmAuth, 'hasFunds', vHome, 'import_in', 'dependency', 'Auth Session → Home');
      link(vmAuth, 'hasFunds', vOps, 'import_in', 'dependency', 'Auth Session → Ops');
      link(vmAuth, 'hasFunds', vAdmin, 'import_in', 'dependency', 'Auth Session → Admin');
      link(vmBilling, 'balance', vCart, 'import_in', 'dependency', 'Billing Ledger → Checkout');
      link(vmBilling, 'Deposit', vmQuota, 'Deposit', 'event', 'Payment → Credit Tenant Quota');
      link(vmQuota, 'balance', vOps, 'import_in', 'state_sync', 'Tenant Quota → Ops Telemetry');
      link(vmBacklog, 'output', vInv, 'import_in', 'dependency', 'Task Backlog → Inventory Ops');

      // Design System & Proof dependencies
      link(uiTokens, 'output', uiCards, 'import_in', 'dependency', 'Brand Tokens → Cards');
      link(uiTokens, 'output', uiBtn, 'import_in', 'dependency', 'Brand Tokens → Buttons');
      link(uiCards, 'output', vOps, 'import_in', 'dependency', 'Verified Cards → Ops');
      link(uiBtn, 'output', vOnboard, 'import_in', 'dependency', 'Action Button → Onboarding');
      link(uiScore, 'score', vAdmin, 'import_in', 'dependency', 'KPI Widget → Admin');
      link(domProofs, 'level', domFsm, 'import_in', 'dependency', 'Hoare Proofs → Order FSM');
      link(domSql, 'output', vInv, 'import_in', 'dependency', 'Orders SQL JOIN → Inventory');
      link(domFeed, 'output', vOps, 'import_in', 'dependency', 'REST Telemetry → Ops');

      // Full multi-screen navigation & event user journeys
      link(vHome, 'Increment', vOps, 'input', 'navigate', 'Launch Operations →', 'slide');
      link(vHome, 'output', vCart, 'input', 'navigate', 'Open Checkout Cart →', 'fade');
      link(vHome, 'output', vAdmin, 'input', 'navigate', 'Open Admin Console →', 'fade');
      link(vOps, 'AddLoad', vInv, 'input', 'navigate', 'Inspect Warehouse →', 'slide');
      link(vOps, 'CoolDown', vAdmin, 'input', 'navigate', 'Tune Tenant Quotas →', 'modal');
      link(vCart, 'AddOne', vOnboard, 'input', 'navigate', 'Proceed to Onboarding →', 'slide');
      link(vCart, 'output', domFsm, 'input', 'navigate', 'Submit to Order FSM →', 'slide');
      link(vOnboard, 'Submit', vmAuth, 'Deposit', 'event', 'Registered → Grant Credits');
      link(vOnboard, 'Submit', vOps, 'input', 'navigate', 'Enter Operations →', 'fade');
      link(vInv, 'RestockSample', vmBacklog, 'AddTask', 'event', 'Low Stock → Create Backlog Task');
      link(domFsm, 'output', vInv, 'RestockSample', 'event', 'Order Shipped → Update Stock');
      link(vAdmin, 'AddLoad', vmQuota, 'Deposit', 'event', 'Raise Quota Limit');

      sln.activeModuleId = vHome.id;
      sln.entryModuleId = vHome.id;
      sln.scratchpads = [
        createScratchpadBoardFromTemplate(sln, 'connected_flow_harness', vHome.id, 'SaaS Journey Connected Harness'),
        createScratchpadBoardFromTemplate(sln, 'responsive_trio', vOps.id, 'OperationsDashboard Responsive Trio'),
        createScratchpadBoardFromTemplate(sln, 'transform_pipeline', vHome.id, 'Home → Ops Derived Transform Suite')
      ];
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
    badge: '5 Pre-Wired Test Boards',
    description:
      'Interactive multi-view design & testing lab with 5 pre-wired Scratchpad boards + live Assertions: Responsive Matrix, Cross-View Pipeline, Form Stress Lab, Boundary Fuzz Lab, and Design System Matrix.',
    projectsSummary: [
      'Board 1: Responsive & Boundary Matrix (Mobile/Tablet/Desktop + Sweep Generator + Assertions)',
      'Board 2: Cross-View Master-Detail Pipeline (Fixture → SessionStore → TaskManager & Inventory)',
      'Board 3: Form Validation & Stress Lab (Multi-Scenario Matrix → Dual Form Previews)',
      'Board 4: Boundary Fuzz & Negative Invariant Lab (Safe Clamped vs Breach Probe)',
      'Board 5: Design System & Control Templates Matrix (WCAG Tokens + Templates)'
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
          ],
          assertions: [
            { id: 'sp_rm_ast_1', name: 'Desktop 2× clamped counter stays ≤ 10', cardId: 'sp_rm_counter_desk', kind: 'invariant_holds', enabled: true },
            { id: 'sp_rm_ast_2', name: 'Cart qty mirrors counter ≥ 0', cardId: 'sp_rm_cart_desk', kind: 'expr', expr: 'qty >= 0', enabled: true }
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
          ],
          assertions: [
            { id: 'sp_pl_ast_1', name: 'SessionStore has active quota > 0', cardId: 'sp_pl_session', kind: 'expr', expr: 'apiQuota > 0', enabled: true },
            { id: 'sp_pl_ast_2', name: 'All pipeline cards preserve Lean 4 invariants', cardId: '*', kind: 'invariant_holds', enabled: true }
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
          ],
          assertions: [
            { id: 'sp_fl_ast_1', name: 'Valid Form canSubmit evaluates true', cardId: 'sp_fl_valid', kind: 'expr', expr: 'canSubmit == true', enabled: true },
            { id: 'sp_fl_ast_2', name: 'All Form & FSM invariants hold', cardId: '*', kind: 'invariant_holds', enabled: true }
          ]
        },
        {
          id: 'sp_board_fuzz_stress',
          name: 'Boundary Fuzz & Negative Invariant Lab',
          description:
            'Side-by-side positive vs negative invariant testing: Clamped Counter stays formally safe while Over-Limit Stress Probe verifies breach detection!',
          snapGrid: true,
          cards: [
            { id: 'sp_fz_safe', moduleId: 'mod_counter', title: 'BoundedCounter · Clamped Safe', x: 420, y: 40, width: 360, height: 340, viewport: 'mobile' },
            { id: 'sp_fz_breach', moduleId: 'mod_counter', title: 'BoundedCounter · Negative Breach Probe', x: 820, y: 40, width: 380, height: 340, viewport: 'mobile' }
          ],
          dataNodes: [
            {
              id: 'sp_fz_gen',
              title: 'Fuzz Sweeper [0..10]',
              kind: 'generator',
              x: 36,
              y: 40,
              color: '#10b981',
              values: { count: 4 },
              generator: { field: 'count', min: 0, max: 10, step: 2, mode: 'boundary', current: 4 }
            },
            {
              id: 'sp_fz_bad',
              title: 'Over-Limit Breach Fixture',
              kind: 'fixture',
              x: 36,
              y: 310,
              color: '#ef4444',
              values: { count: 25 }
            }
          ],
          wires: [
            { id: 'sp_fz_w1', fromKind: 'data', fromNodeId: 'sp_fz_gen', fromField: 'count', toCardId: 'sp_fz_safe', toField: 'count', transformExpr: 'Math.min(10, x)', label: 'Clamped ≤ 10', enabled: true },
            { id: 'sp_fz_w2', fromKind: 'data', fromNodeId: 'sp_fz_bad', fromField: 'count', toCardId: 'sp_fz_breach', toField: 'count', label: 'Breach Probe (25)', enabled: true }
          ],
          assertions: [
            { id: 'sp_fz_ast_1', name: 'Clamped card preserves bound invariant', cardId: 'sp_fz_safe', kind: 'invariant_holds', enabled: true },
            { id: 'sp_fz_ast_2', name: 'Negative probe detects invariant violation', cardId: 'sp_fz_breach', kind: 'invariant_fails', enabled: true }
          ]
        },
        {
          id: 'sp_board_design_matrix',
          name: 'Design System & Control Templates Matrix',
          description:
            'Inspect WCAG VerifiedDesignPortal, TemplatedDesignStudio, and VerifiedTemplatesStudio live side-by-side.',
          snapGrid: true,
          cards: [
            { id: 'sp_ds_portal', moduleId: 'mod_design_portal', title: 'VerifiedDesignPortal (WCAG + i18n)', x: 60, y: 40, width: 460, height: 420, viewport: 'tablet' },
            { id: 'sp_ds_kit', moduleId: 'mod_templated_kit', title: 'TemplatedDesignStudio (Controls)', x: 560, y: 40, width: 460, height: 420, viewport: 'tablet' },
            { id: 'sp_ds_ver', moduleId: 'mod_verified_templates', title: 'VerifiedTemplatesStudio (Multi-Root)', x: 1060, y: 40, width: 460, height: 420, viewport: 'tablet' }
          ],
          dataNodes: [],
          wires: [],
          assertions: [
            { id: 'sp_ds_ast_1', name: 'All Design System & Template views pass invariants', cardId: '*', kind: 'invariant_holds', enabled: true }
          ]
        }
      ];
      return sln;
    }
  },
  {
    id: 'di_starter',
    name: 'DI, IoC & Mocking Starter (Simple)',
    category: 'Architecture',
    badge: '2 Projects · 4 Modules · Mock Harness',
    description:
      'Simple, approachable Clean DI solution showcasing Domain Model → Service Contract → Concrete & Mock Service → IoC Container → Live View, plus a Scratchpad Live vs. Mock Fault Harness.',
    projectsSummary: [
      'DomainAndServices (AccountDomain, AccountDiServices)',
      'PresentationApp (AccountViewModel, AccountQuickstartView)',
      '1 Pre-Wired Scratchpad DI & Mock Fault-Injection Board'
    ],
    create: (name, description) => {
      const sln = createBlankSolutionShell(
        name,
        description || 'Simple Dependency Injection, IoC Container, and Mock Service starter solution'
      );
      const coreProj = addProjectShell(sln, 'DomainAndServices', {
        namespace: 'Starter.Domain',
        color: '#8b5cf6',
        description: 'Domain entities, service contracts, IoC container & swappable mocks',
        folders: ['Domain', 'Services']
      });
      const uiProj = addProjectShell(sln, 'PresentationApp', {
        namespace: 'Starter.App',
        color: '#3b82f6',
        description: 'ViewModels and Live UI screens consuming DI services',
        folders: ['ViewModels', 'Views'],
        references: [coreProj.id]
      });

      const domMod = createModuleFromTemplate(sln, coreProj.id, 'domain_entity_model', 'AccountDomain', 'Domain')!;
      const svcMod = createModuleFromTemplate(sln, coreProj.id, 'di_service_container', 'AccountDiServices', 'Services')!;
      const vmMod = createModuleFromTemplate(sln, uiProj.id, 'viewmodel_store', 'AccountViewModel', 'ViewModels')!;
      const viewMod = createModuleFromTemplate(sln, uiProj.id, 'di_service_container', 'AccountQuickstartView', 'Views')!;

      addWorkflowLink(sln, { fromModuleId: domMod.id, fromPort: 'output', toModuleId: svcMod.id, toPort: 'input', kind: 'dependency', label: 'Domain Entity → Service' });
      addWorkflowLink(sln, { fromModuleId: svcMod.id, fromPort: 'output', toModuleId: vmMod.id, toPort: 'input', kind: 'dependency', label: 'IoC Container → ViewModel' });
      addWorkflowLink(sln, { fromModuleId: vmMod.id, fromPort: 'output', toModuleId: viewMod.id, toPort: 'input', kind: 'state_sync', label: 'Sync Account State' });
      addWorkflowLink(sln, { fromModuleId: viewMod.id, fromPort: 'output', toModuleId: svcMod.id, toPort: 'input', kind: 'event', label: 'Dispatch Deposit' });

      sln.activeModuleId = viewMod.id;
      sln.entryModuleId = viewMod.id;
      sln.scratchpads = [
        createScratchpadBoardFromTemplate(sln, 'di_mock_harness', viewMod.id, 'Account DI · Live vs. Stub vs. 504 Fault')
      ];
      return sln;
    }
  },
  {
    id: 'enterprise_di_orm',
    name: 'Full Clean Architecture: DI, IoC, Domain, ORM & Mocking',
    category: 'Showcase',
    badge: '4 Projects · 8 Modules · 10 Flow Wires · 2 Mock Boards',
    description:
      'Complete layered Clean Architecture enterprise solution uniting Domain Object Models, PostgreSQL/EF/Diesel Database Mappings, Service Contracts, Concrete Services, IoC Composition Root, Swappable Mocks, Flow wiring, and Scratchpad Fault-Injection testing.',
    projectsSummary: [
      'Domain.Models (CustomerDomain, OrderAggregate)',
      'Infrastructure.Database (OrdersPostgresMap, CustomersDbMap)',
      'Application.Services (EnterpriseIoCServices, PaymentMockSuite)',
      'Presentation.Views (CommerceViewModel, CleanArchCheckoutView)'
    ],
    create: (name, description) => {
      const sln = createBlankSolutionShell(
        name,
        description || 'Full Clean Architecture showcase: Domain Models, ORM Mapping, IoC/DI Containers, Services & Mocking'
      );
      const domProj = addProjectShell(sln, 'Domain.Models', {
        namespace: 'Commerce.Domain',
        color: '#0ea5e9',
        description: 'Pure domain entities, aggregates, value objects & Lean 4 invariants',
        folders: ['Entities', 'Aggregates']
      });
      const dbProj = addProjectShell(sln, 'Infrastructure.Database', {
        namespace: 'Commerce.Infrastructure',
        color: '#14b8a6',
        description: 'SQL/EF Core/Diesel ORM entity mappings, FK relations & seed repositories',
        folders: ['Mappings', 'Repositories'],
        references: [domProj.id]
      });
      const svcProj = addProjectShell(sln, 'Application.Services', {
        namespace: 'Commerce.Services',
        color: '#8b5cf6',
        description: 'Service contracts, concrete services, IoC containers & mock fault doubles',
        folders: ['Contracts', 'Container', 'Mocks'],
        references: [domProj.id, dbProj.id]
      });
      const uiProj = addProjectShell(sln, 'Presentation.Views', {
        namespace: 'Commerce.App',
        color: '#3b82f6',
        description: 'ViewModels and interactive screens powered by verified IoC services',
        folders: ['ViewModels', 'Views'],
        references: [domProj.id, svcProj.id]
      });

      const custDom = createModuleFromTemplate(sln, domProj.id, 'domain_entity_model', 'CustomerDomain', 'Entities')!;
      const ordDom = createModuleFromTemplate(sln, domProj.id, 'domain_entity_model', 'OrderAggregate', 'Aggregates')!;
      const ordDb = createModuleFromTemplate(sln, dbProj.id, 'db_orm_repository', 'OrdersPostgresMap', 'Mappings')!;
      const custDb = createModuleFromTemplate(sln, dbProj.id, 'db_orm_repository', 'CustomersDbMap', 'Repositories')!;
      const iocMod = createModuleFromTemplate(sln, svcProj.id, 'mock_fault_double', 'EnterpriseIoCServices', 'Container')!;
      const mockMod = createModuleFromTemplate(sln, svcProj.id, 'di_service_container', 'PaymentMockSuite', 'Mocks')!;
      const vmMod = createModuleFromTemplate(sln, uiProj.id, 'viewmodel_store', 'CommerceViewModel', 'ViewModels')!;
      const checkoutView = createModuleFromTemplate(sln, uiProj.id, 'mock_fault_double', 'CleanArchCheckoutView', 'Views')!;

      addWorkflowLink(sln, { fromModuleId: custDom.id, fromPort: 'output', toModuleId: ordDom.id, toPort: 'input', kind: 'dependency', label: 'Customer FK → Order' });
      addWorkflowLink(sln, { fromModuleId: ordDom.id, fromPort: 'output', toModuleId: ordDb.id, toPort: 'input', kind: 'dependency', label: 'Order → Postgres Table' });
      addWorkflowLink(sln, { fromModuleId: custDom.id, fromPort: 'output', toModuleId: custDb.id, toPort: 'input', kind: 'dependency', label: 'Customer → DB Map' });
      addWorkflowLink(sln, { fromModuleId: ordDb.id, fromPort: 'output', toModuleId: iocMod.id, toPort: 'input', kind: 'dependency', label: 'IOrderRepository → IoC' });
      addWorkflowLink(sln, { fromModuleId: custDb.id, fromPort: 'output', toModuleId: iocMod.id, toPort: 'input', kind: 'dependency', label: 'ICustomerRepo → IoC' });
      addWorkflowLink(sln, { fromModuleId: mockMod.id, fromPort: 'output', toModuleId: iocMod.id, toPort: 'input', kind: 'dependency', label: 'Mock Overrides → IoC' });
      addWorkflowLink(sln, { fromModuleId: iocMod.id, fromPort: 'output', toModuleId: vmMod.id, toPort: 'input', kind: 'state_sync', label: 'Inject Services → VM' });
      addWorkflowLink(sln, { fromModuleId: vmMod.id, fromPort: 'output', toModuleId: checkoutView.id, toPort: 'input', kind: 'state_sync', label: 'Bind Commerce VM' });
      addWorkflowLink(sln, { fromModuleId: checkoutView.id, fromPort: 'output', toModuleId: iocMod.id, toPort: 'input', kind: 'event', label: 'ProcessOrder Command' });
      addWorkflowLink(sln, { fromModuleId: checkoutView.id, fromPort: 'output', toModuleId: mockMod.id, toPort: 'input', kind: 'navigate', label: 'Open Payment Mock Lab', transition: 'slide' });

      sln.activeModuleId = checkoutView.id;
      sln.entryModuleId = checkoutView.id;
      sln.scratchpads = [
        createScratchpadBoardFromTemplate(sln, 'di_mock_harness', checkoutView.id, 'Clean Arch · Live vs. Stub vs. 504 Fault'),
        createScratchpadBoardFromTemplate(sln, 'connected_flow_harness', checkoutView.id, 'Connected DI & ORM Cluster Test')
      ];
      return sln;
    }
  },
  {
    id: 'graphics_2d_3d_starter',
    name: '2D Canvas & 3D WebGL Graphics Starter',
    category: 'Starter',
    badge: '2 Projects · 3 Graphics Views · Live 2D & 3D',
    description: 'Clean starter combining a reactive 2D Vector Canvas & DrawingContext board with a live WebGL 3D Model Viewport and shared controls.',
    projectsSummary: [
      'Graphics.2D (VectorCanvasView, GaugeDrawingContext)',
      'Graphics.3D (WebGLSceneView)'
    ],
    create: (name, description) => {
      const sln = createBlankSolutionShell(name, description || '2D Canvas, DrawingContext & 3D WebGL Graphics Starter');
      const p2d = addProjectShell(sln, 'Graphics.2D', {
        namespace: 'Gfx.TwoD',
        color: '#ec4899',
        description: 'Interactive 2D Canvas controls, Vector Shapes & DrawingContext pipelines',
        folders: ['Canvas', 'DrawingContext']
      });
      const p3d = addProjectShell(sln, 'Graphics.3D', {
        namespace: 'Gfx.ThreeD',
        color: '#06b6d4',
        description: 'Hardware-accelerated WebGL 3D viewports, procedural meshes & Wavefront OBJ models',
        folders: ['Scenes'],
        references: [p2d.id]
      });
      const c2d = createModuleFromTemplate(sln, p2d.id, 'canvas_2d_drawing', 'VectorCanvasView', 'Canvas')!;
      const gCtx = createModuleFromTemplate(sln, p2d.id, 'drawing_context_custom', 'GaugeDrawingContext', 'DrawingContext')!;
      const v3d = createModuleFromTemplate(sln, p3d.id, 'webgl_3d_scene', 'WebGLSceneView', 'Scenes')!;

      addWorkflowLink(sln, { fromModuleId: gCtx.id, fromPort: 'output', toModuleId: c2d.id, toPort: 'input', kind: 'dependency', label: 'DrawingContext → Canvas' });
      addWorkflowLink(sln, { fromModuleId: c2d.id, fromPort: 'output', toModuleId: v3d.id, toPort: 'input', kind: 'navigate', label: 'Switch to 3D Viewport →', transition: 'slide' });
      addWorkflowLink(sln, { fromModuleId: v3d.id, fromPort: 'output', toModuleId: c2d.id, toPort: 'input', kind: 'navigate', label: 'Back to 2D Canvas ←', transition: 'fade' });

      sln.activeModuleId = v3d.id;
      sln.entryModuleId = c2d.id;
      sln.scratchpads = [
        createScratchpadBoardFromTemplate(sln, 'connected_flow_harness', v3d.id, '2D Canvas & 3D WebGL Live Visual Lab')
      ];
      return sln;
    }
  },
  {
    id: 'graphics_cad_suite',
    name: 'Full 2D/3D CAD & Visual Studio Suite',
    category: 'Showcase',
    badge: '3 Projects · 6 Modules · 2D Canvas + DrawingContext + WebGL 3D',
    description:
      'Complete multi-view CAD & visualization showcase featuring 2D Vector Sketch Canvas, Low-Level DrawingContext HUD Gauges, WebGL 3D Mesh & OBJ Viewer, Shared ViewModels, Flow wiring, and Scratchpad visual regression boards.',
    projectsSummary: [
      'Shared.ViewModels (CadSceneViewModel)',
      'Graphics.2D (SketchPadCanvas, TelemetryGaugeCtx)',
      'Graphics.3D (AssemblyWebGL3D, CrystalObjInspector, OverviewDashboard)'
    ],
    create: (name, description) => {
      const sln = createBlankSolutionShell(name, description || 'Full 2D Canvas, DrawingContext & 3D WebGL CAD Showcase');
      const vmProj = addProjectShell(sln, 'Shared.ViewModels', {
        namespace: 'Cad.ViewModels',
        color: '#8b5cf6',
        description: 'Shared angle, scale, and geometry parameter ViewModels',
        folders: ['ViewModels']
      });
      const twoDProj = addProjectShell(sln, 'Graphics.2D', {
        namespace: 'Cad.TwoD',
        color: '#ec4899',
        description: 'Interactive 2D SketchPad & low-level DrawingContext visual layers',
        folders: ['Canvas', 'DrawingContext'],
        references: [vmProj.id]
      });
      const threeDProj = addProjectShell(sln, 'Graphics.3D', {
        namespace: 'Cad.ThreeD',
        color: '#06b6d4',
        description: 'WebGL 3D model assembly scenes, custom OBJ models & lighting',
        folders: ['Scenes', 'Dashboards'],
        references: [vmProj.id, twoDProj.id]
      });

      const vmMod = createModuleFromTemplate(sln, vmProj.id, 'viewmodel_store', 'CadSceneViewModel', 'ViewModels')!;
      const sketch2d = createModuleFromTemplate(sln, twoDProj.id, 'canvas_2d_drawing', 'SketchPadCanvas', 'Canvas')!;
      const gaugeCtx = createModuleFromTemplate(sln, twoDProj.id, 'drawing_context_custom', 'TelemetryGaugeCtx', 'DrawingContext')!;
      const webgl3d = createModuleFromTemplate(sln, threeDProj.id, 'webgl_3d_scene', 'AssemblyWebGL3D', 'Scenes')!;
      const objInspect = createModuleFromTemplate(sln, threeDProj.id, 'webgl_3d_scene', 'CrystalObjInspector', 'Scenes')!;
      const dash = createModuleFromTemplate(sln, threeDProj.id, 'dashboard_screen', 'OverviewDashboard', 'Dashboards')!;

      addWorkflowLink(sln, { fromModuleId: vmMod.id, fromPort: 'output', toModuleId: sketch2d.id, toPort: 'input', kind: 'state_sync', label: 'Sync 2D Params' });
      addWorkflowLink(sln, { fromModuleId: vmMod.id, fromPort: 'output', toModuleId: webgl3d.id, toPort: 'input', kind: 'state_sync', label: 'Sync 3D Transform' });
      addWorkflowLink(sln, { fromModuleId: gaugeCtx.id, fromPort: 'output', toModuleId: sketch2d.id, toPort: 'input', kind: 'dependency', label: 'HUD DrawingContext' });
      addWorkflowLink(sln, { fromModuleId: sketch2d.id, fromPort: 'output', toModuleId: webgl3d.id, toPort: 'input', kind: 'navigate', label: 'Extrude to 3D →', transition: 'slide' });
      addWorkflowLink(sln, { fromModuleId: webgl3d.id, fromPort: 'output', toModuleId: objInspect.id, toPort: 'input', kind: 'navigate', label: 'Inspect OBJ Mesh →', transition: 'fade' });
      addWorkflowLink(sln, { fromModuleId: dash.id, fromPort: 'output', toModuleId: sketch2d.id, toPort: 'input', kind: 'navigate', label: 'Open 2D SketchPad →', transition: 'slide' });

      sln.activeModuleId = webgl3d.id;
      sln.entryModuleId = sketch2d.id;
      sln.scratchpads = [
        createScratchpadBoardFromTemplate(sln, 'connected_flow_harness', webgl3d.id, '2D Canvas + 3D WebGL CAD Comparison'),
        createScratchpadBoardFromTemplate(sln, 'boundary_stress', sketch2d.id, '2D Shape Radius Boundary Stress')
      ];
      return sln;
    }
  },
  {
    id: 'rich_doc_starter',
    name: 'Rich Text Document & WYSIWYG Publishing Starter',
    category: 'Starter',
    badge: '2 Projects · 3 Document Views · WYSIWYG + Export',
    description: 'Clean starter uniting an interactive WYSIWYG Rich Text Document Editor with a dynamic data-bound Commercial Proposal & Invoice Builder.',
    projectsSummary: [
      'Documents.Primitives (EditorialBlocksKit)',
      'Documents.Apps (SpecificationDocument, CommercialProposalDoc)'
    ],
    create: (name, description) => {
      const sln = createBlankSolutionShell(name, description || 'Rich Text Document & WYSIWYG Publishing Starter');
      const primProj = addProjectShell(sln, 'Documents.Primitives', {
        namespace: 'Docs.Primitives',
        color: '#a855f7',
        description: 'Reusable document sections, tables, callouts & editorial blocks',
        folders: ['Primitives']
      });
      const appProj = addProjectShell(sln, 'Documents.Apps', {
        namespace: 'Docs.Apps',
        color: '#0ea5e9',
        description: 'Interactive WYSIWYG editors and reactive commercial report documents',
        folders: ['Editor', 'Reports'],
        references: [primProj.id]
      });
      const kit = createModuleFromTemplate(sln, primProj.id, 'doc_primitives_kit', 'EditorialBlocksKit', 'Primitives')!;
      const ed = createModuleFromTemplate(sln, appProj.id, 'rich_doc_page', 'SpecificationDocument', 'Editor')!;
      const rep = createModuleFromTemplate(sln, appProj.id, 'dynamic_report_doc', 'CommercialProposalDoc', 'Reports')!;

      addWorkflowLink(sln, { fromModuleId: kit.id, fromPort: 'output', toModuleId: ed.id, toPort: 'input', kind: 'dependency', label: 'Primitives → Editor' });
      addWorkflowLink(sln, { fromModuleId: ed.id, fromPort: 'output', toModuleId: rep.id, toPort: 'input', kind: 'navigate', label: 'Open Proposal Builder →', transition: 'slide' });

      sln.activeModuleId = ed.id;
      sln.entryModuleId = ed.id;
      sln.scratchpads = [
        createScratchpadBoardFromTemplate(sln, 'connected_flow_harness', ed.id, 'Rich Document Editor & Proposal Lab')
      ];
      return sln;
    }
  },
  {
    id: 'enterprise_doc_publishing_suite',
    name: 'Enterprise Document Publishing & Report Suite',
    category: 'Showcase',
    badge: '3 Projects · 6 Modules · WYSIWYG + Dynamic Reports + Scratchpad',
    description:
      'Complete multi-project enterprise publishing workspace featuring Shared Document ViewModels, Reusable Editorial Block Kits, RFC WYSIWYG Editor, Executive A4 Proposal Builder, Contract Review Board, and Scratchpad visual regression tests.',
    projectsSummary: [
      'Publishing.ViewModels (EditorialMetaVM)',
      'Publishing.Primitives (EditorialBlocksKit, ComplianceChecklist)',
      'Publishing.Documents (ArchitectureRfcEditor, ExecutiveProposalDoc, ReleaseNotesDoc)'
    ],
    create: (name, description) => {
      const sln = createBlankSolutionShell(name, description || 'Enterprise Document Publishing & Report Suite');
      const vmProj = addProjectShell(sln, 'Publishing.ViewModels', {
        namespace: 'Pub.ViewModels',
        color: '#8b5cf6',
        description: 'Shared metadata, client parameters & revision ViewModels',
        folders: ['ViewModels']
      });
      const primProj = addProjectShell(sln, 'Publishing.Primitives', {
        namespace: 'Pub.Primitives',
        color: '#a855f7',
        description: 'Reusable editorial sections, callouts & verified compliance checklists',
        folders: ['Blocks', 'Compliance'],
        references: [vmProj.id]
      });
      const docProj = addProjectShell(sln, 'Publishing.Documents', {
        namespace: 'Pub.Documents',
        color: '#0ea5e9',
        description: 'Interactive WYSIWYG editors, A4 proposals & multi-format exporters',
        folders: ['RFC', 'Commercial', 'Releases'],
        references: [vmProj.id, primProj.id]
      });

      const vm = createModuleFromTemplate(sln, vmProj.id, 'viewmodel_store', 'EditorialMetaVM', 'ViewModels')!;
      const kit = createModuleFromTemplate(sln, primProj.id, 'doc_primitives_kit', 'EditorialBlocksKit', 'Blocks')!;
      const chk = createModuleFromTemplate(sln, primProj.id, 'doc_primitives_kit', 'ComplianceChecklist', 'Compliance')!;
      const rfc = createModuleFromTemplate(sln, docProj.id, 'rich_doc_page', 'ArchitectureRfcEditor', 'RFC')!;
      const prop = createModuleFromTemplate(sln, docProj.id, 'dynamic_report_doc', 'ExecutiveProposalDoc', 'Commercial')!;
      const rel = createModuleFromTemplate(sln, docProj.id, 'rich_doc_page', 'ReleaseNotesDoc', 'Releases')!;

      addWorkflowLink(sln, { fromModuleId: vm.id, fromPort: 'output', toModuleId: rfc.id, toPort: 'input', kind: 'state_sync', label: 'Sync Editorial Meta' });
      addWorkflowLink(sln, { fromModuleId: vm.id, fromPort: 'output', toModuleId: prop.id, toPort: 'input', kind: 'state_sync', label: 'Sync Client Pricing' });
      addWorkflowLink(sln, { fromModuleId: kit.id, fromPort: 'output', toModuleId: rfc.id, toPort: 'input', kind: 'dependency', label: 'Editorial Primitives' });
      addWorkflowLink(sln, { fromModuleId: chk.id, fromPort: 'output', toModuleId: prop.id, toPort: 'input', kind: 'dependency', label: 'Compliance Checklist' });
      addWorkflowLink(sln, { fromModuleId: rfc.id, fromPort: 'output', toModuleId: prop.id, toPort: 'input', kind: 'navigate', label: 'Switch to Commercial Proposal →', transition: 'slide' });
      addWorkflowLink(sln, { fromModuleId: prop.id, fromPort: 'output', toModuleId: rel.id, toPort: 'input', kind: 'navigate', label: 'Publish Release Notes →', transition: 'fade' });

      sln.activeModuleId = prop.id;
      sln.entryModuleId = rfc.id;
      sln.scratchpads = [
        createScratchpadBoardFromTemplate(sln, 'connected_flow_harness', prop.id, 'RFC + Proposal Live Comparison Board'),
        createScratchpadBoardFromTemplate(sln, 'boundary_stress', prop.id, 'Discount Invariant Boundary Stress')
      ];
      return sln;
    }
  },
  {
    id: 'media_av_starter',
    name: 'Audio & Video Frame-by-Frame DSP Starter',
    category: 'Starter',
    badge: '2 Projects · 3 Media Workbenches · WAV + WebM + DSP',
    description: 'Starter combining the low-level PCM Audio DSP Editor (Biquad/Delay/Compressor/FFT) with the Frame-by-Frame RGBA Video Editor (LUT/Sharpen/Paint).',
    projectsSummary: [
      'Media.Audio (AudioDspWorkbench)',
      'Media.Video (VideoFrameWorkbench, SobelChromaPipeline)'
    ],
    create: (name, description) => {
      const sln = createBlankSolutionShell(name, description || 'Audio & Video Frame-by-Frame DSP Starter');
      const audProj = addProjectShell(sln, 'Media.Audio', {
        namespace: 'Media.Audio',
        color: '#10b981',
        description: 'Low-level PCM synthesis, Biquad/Delay/Compressor DSP & WAV export',
        folders: ['Audio']
      });
      const vidProj = addProjectShell(sln, 'Media.Video', {
        namespace: 'Media.Video',
        color: '#6366f1',
        description: 'Frame-by-frame RGBA video editing, pixel/kernel DSP & WebM/PNG export',
        folders: ['Video', 'Kernels'],
        references: [audProj.id]
      });
      const aud = createModuleFromTemplate(sln, audProj.id, 'media_audio_dsp', 'AudioDspWorkbench', 'Audio')!;
      const vid = createModuleFromTemplate(sln, vidProj.id, 'media_video_frame_editor', 'VideoFrameWorkbench', 'Video')!;
      const sob = createModuleFromTemplate(sln, vidProj.id, 'media_av_pipeline', 'SobelChromaPipeline', 'Kernels')!;

      addWorkflowLink(sln, { fromModuleId: aud.id, fromPort: 'output', toModuleId: vid.id, toPort: 'input', kind: 'dependency', label: 'Master Audio → Video Timeline' });
      addWorkflowLink(sln, { fromModuleId: vid.id, fromPort: 'output', toModuleId: sob.id, toPort: 'input', kind: 'navigate', label: 'Inspect Sobel Kernel →', transition: 'slide' });

      sln.activeModuleId = vid.id;
      sln.entryModuleId = aud.id;
      sln.scratchpads = [
        createScratchpadBoardFromTemplate(sln, 'connected_flow_harness', vid.id, 'Audio & Video DSP Side-by-Side Lab')
      ];
      return sln;
    }
  },
  {
    id: 'broadcast_media_dsp_suite',
    name: 'Full Broadcast A/V Mastering & Frame DSP Suite',
    category: 'Showcase',
    badge: '3 Projects · 6 Modules · Audio DAW + Frame Video + DSP Kernels',
    description:
      'Complete multi-project broadcast mastering & VFX suite uniting Shared Transport ViewModels, Multi-Stage Audio DSP Chains, Frame-by-Frame Color/LUT Grading, Sobel/Chroma Key VFX Pipelines, Flow wiring, and Scratchpad A/V regression boards.',
    projectsSummary: [
      'Broadcast.ViewModels (TransportControlVM)',
      'Broadcast.Audio (MasteringAudioDAW, SynthRackDSP)',
      'Broadcast.Video (FrameColorGrader, SobelVfxInspector, MasteringDashboard)'
    ],
    create: (name, description) => {
      const sln = createBlankSolutionShell(name, description || 'Full Broadcast A/V Mastering & Frame DSP Suite');
      const vmProj = addProjectShell(sln, 'Broadcast.ViewModels', {
        namespace: 'Broadcast.VM',
        color: '#8b5cf6',
        description: 'Shared frame rate, exposure & DSP cutoff ViewModels',
        folders: ['ViewModels']
      });
      const audProj = addProjectShell(sln, 'Broadcast.Audio', {
        namespace: 'Broadcast.Audio',
        color: '#10b981',
        description: 'PCM Audio Mastering DAW, Biquad/Delay/Compressor chains & WAV export',
        folders: ['DAW', 'Racks'],
        references: [vmProj.id]
      });
      const vidProj = addProjectShell(sln, 'Broadcast.Video', {
        namespace: 'Broadcast.Video',
        color: '#6366f1',
        description: 'Frame-by-frame RGBA video editors, LUT color graders & Sobel VFX kernels',
        folders: ['Grading', 'VFX', 'Monitor'],
        references: [vmProj.id, audProj.id]
      });

      const vm = createModuleFromTemplate(sln, vmProj.id, 'viewmodel_store', 'TransportControlVM', 'ViewModels')!;
      const daw = createModuleFromTemplate(sln, audProj.id, 'media_audio_dsp', 'MasteringAudioDAW', 'DAW')!;
      const rack = createModuleFromTemplate(sln, audProj.id, 'media_audio_dsp', 'SynthRackDSP', 'Racks')!;
      const grade = createModuleFromTemplate(sln, vidProj.id, 'media_video_frame_editor', 'FrameColorGrader', 'Grading')!;
      const vfx = createModuleFromTemplate(sln, vidProj.id, 'media_av_pipeline', 'SobelVfxInspector', 'VFX')!;
      const mon = createModuleFromTemplate(sln, vidProj.id, 'dashboard_screen', 'MasteringDashboard', 'Monitor')!;

      addWorkflowLink(sln, { fromModuleId: vm.id, fromPort: 'output', toModuleId: daw.id, toPort: 'input', kind: 'state_sync', label: 'Sync Audio Clock' });
      addWorkflowLink(sln, { fromModuleId: vm.id, fromPort: 'output', toModuleId: grade.id, toPort: 'input', kind: 'state_sync', label: 'Sync Frame Rate' });
      addWorkflowLink(sln, { fromModuleId: rack.id, fromPort: 'output', toModuleId: daw.id, toPort: 'input', kind: 'dependency', label: 'Synth Bus → DAW' });
      addWorkflowLink(sln, { fromModuleId: daw.id, fromPort: 'output', toModuleId: grade.id, toPort: 'input', kind: 'dependency', label: 'Master WAV → Video' });
      addWorkflowLink(sln, { fromModuleId: grade.id, fromPort: 'output', toModuleId: vfx.id, toPort: 'input', kind: 'navigate', label: 'Open Sobel VFX →', transition: 'slide' });
      addWorkflowLink(sln, { fromModuleId: mon.id, fromPort: 'output', toModuleId: grade.id, toPort: 'input', kind: 'navigate', label: 'Launch Grader →', transition: 'fade' });

      sln.activeModuleId = grade.id;
      sln.entryModuleId = daw.id;
      sln.scratchpads = [
        createScratchpadBoardFromTemplate(sln, 'connected_flow_harness', grade.id, 'Broadcast Audio DAW + Frame Video Board'),
        createScratchpadBoardFromTemplate(sln, 'boundary_stress', daw.id, 'Audio Filter Cutoff Boundary Stress')
      ];
      return sln;
    }
  },
  {
    id: 'office_ribbon_starter',
    name: 'Office Ribbon Starter (Word + Excel)',
    category: 'Starter',
    badge: '2 Projects · Word & Excel Ribbons · KeyTips + Backstage',
    description: 'Starter solution uniting Microsoft Word and Excel-compatible node-based Ribbons, File Backstage, QAT, Contextual Tabs, and ControlTemplate chrome.',
    projectsSummary: [
      'Office.Word (WordRibbonWorkbench)',
      'Office.Excel (ExcelRibbonWorkbench, RibbonStyleGalleryKit)'
    ],
    create: (name, description) => {
      const sln = createBlankSolutionShell(name, description || 'Office Ribbon Starter (Word + Excel)');
      const wordProj = addProjectShell(sln, 'Office.Word', {
        namespace: 'Office.Word',
        color: '#185abd',
        description: 'Word-style Ribbon, Backstage View & Document ViewModel',
        folders: ['Ribbon']
      });
      const excelProj = addProjectShell(sln, 'Office.Excel', {
        namespace: 'Office.Excel',
        color: '#107c41',
        description: 'Excel-style Ribbon, AutoSum Split Menu & Style Galleries',
        folders: ['Ribbon', 'Templates'],
        references: [wordProj.id]
      });
      const wordMod = createModuleFromTemplate(sln, wordProj.id, 'ribbon_office_shell', 'WordRibbonWorkbench', 'Ribbon')!;
      const excelMod = createModuleFromTemplate(sln, excelProj.id, 'ribbon_contextual_tab', 'ExcelRibbonWorkbench', 'Ribbon')!;
      const galMod = createModuleFromTemplate(sln, excelProj.id, 'ribbon_style_gallery', 'RibbonStyleGalleryKit', 'Templates')!;

      addWorkflowLink(sln, { fromModuleId: wordMod.id, fromPort: 'output', toModuleId: excelMod.id, toPort: 'input', kind: 'navigate', label: 'Switch to Excel Ribbon →', transition: 'slide' });
      addWorkflowLink(sln, { fromModuleId: galMod.id, fromPort: 'output', toModuleId: wordMod.id, toPort: 'input', kind: 'dependency', label: 'Shared Ribbon Styles' });

      sln.activeModuleId = wordMod.id;
      sln.entryModuleId = wordMod.id;
      sln.scratchpads = [
        createScratchpadBoardFromTemplate(sln, 'connected_flow_harness', wordMod.id, 'Word + Excel Office Ribbon Side-by-Side')
      ];
      return sln;
    }
  },
  {
    id: 'enterprise_office_ribbon_suite',
    name: 'Enterprise Office 365 Ribbon & Document Suite',
    category: 'Showcase',
    badge: '3 Projects · 6 Modules · Templated Ribbons + Rich Docs + Shared VMs',
    description:
      'Complete Office 365-class multi-project workspace uniting Shared Command ViewModels, Verified Ribbon ControlTemplates, Word & Excel Ribbons, Rich Text Document Editing, Flow Navigation, and Scratchpad QA Boards.',
    projectsSummary: [
      'Office.ViewModels (CommandSessionVM)',
      'Office.Templates (RibbonStyleGalleryKit, OfficeDesignKit)',
      'Office.Apps (WordRibbonApp, ExcelRibbonApp, RichDocWorkspace)'
    ],
    create: (name, description) => {
      const sln = createBlankSolutionShell(name, description || 'Enterprise Office 365 Ribbon & Document Suite');
      const vmProj = addProjectShell(sln, 'Office.ViewModels', {
        namespace: 'Office.VM',
        color: '#8b5cf6',
        description: 'Shared ribbon session, formatting & zoom ViewModels',
        folders: ['ViewModels']
      });
      const tplProj = addProjectShell(sln, 'Office.Templates', {
        namespace: 'Office.Templates',
        color: '#ec4899',
        description: 'Shared ControlTemplates and Ribbon Style Galleries',
        folders: ['Ribbon', 'Controls'],
        references: [vmProj.id]
      });
      const appProj = addProjectShell(sln, 'Office.Apps', {
        namespace: 'Office.Apps',
        color: '#185abd',
        description: 'Word & Excel Office Ribbon applications and Rich Document workspace',
        folders: ['Word', 'Excel', 'Docs'],
        references: [vmProj.id, tplProj.id]
      });

      const vm = createModuleFromTemplate(sln, vmProj.id, 'viewmodel_store', 'CommandSessionVM', 'ViewModels')!;
      const gal = createModuleFromTemplate(sln, tplProj.id, 'ribbon_style_gallery', 'RibbonStyleGalleryKit', 'Ribbon')!;
      const kit = createModuleFromTemplate(sln, tplProj.id, 'control_template_kit', 'OfficeDesignKit', 'Controls')!;
      const word = createModuleFromTemplate(sln, appProj.id, 'ribbon_office_shell', 'WordRibbonApp', 'Word')!;
      const excel = createModuleFromTemplate(sln, appProj.id, 'ribbon_contextual_tab', 'ExcelRibbonApp', 'Excel')!;
      const doc = createModuleFromTemplate(sln, appProj.id, 'rich_doc_page', 'RichDocWorkspace', 'Docs')!;

      addWorkflowLink(sln, { fromModuleId: vm.id, fromPort: 'output', toModuleId: word.id, toPort: 'input', kind: 'state_sync', label: 'Sync Word VM' });
      addWorkflowLink(sln, { fromModuleId: vm.id, fromPort: 'output', toModuleId: excel.id, toPort: 'input', kind: 'state_sync', label: 'Sync Excel VM' });
      addWorkflowLink(sln, { fromModuleId: gal.id, fromPort: 'output', toModuleId: word.id, toPort: 'input', kind: 'dependency', label: 'Styles Gallery → Word' });
      addWorkflowLink(sln, { fromModuleId: kit.id, fromPort: 'output', toModuleId: word.id, toPort: 'input', kind: 'dependency', label: 'ControlTemplate Chrome' });
      addWorkflowLink(sln, { fromModuleId: word.id, fromPort: 'output', toModuleId: doc.id, toPort: 'input', kind: 'navigate', label: 'Open Rich Document →', transition: 'slide' });
      addWorkflowLink(sln, { fromModuleId: word.id, fromPort: 'output', toModuleId: excel.id, toPort: 'input', kind: 'navigate', label: 'Open Excel Ribbon →', transition: 'fade' });

      sln.activeModuleId = word.id;
      sln.entryModuleId = word.id;
      sln.scratchpads = [
        createScratchpadBoardFromTemplate(sln, 'connected_flow_harness', word.id, 'Office 365 Word + Excel Ribbon QA Board'),
        createScratchpadBoardFromTemplate(sln, 'responsive_trio', word.id, 'Ribbon Container-Query Responsive Trio')
      ];
      return sln;
    }
  },
  {
    id: 'reporting_forms_starter',
    name: 'Reporting & Provable Forms Starter',
    category: 'Starter',
    badge: '2 Projects · Banded Reports + Multi-Step Forms + PDF/Office Export',
    description: 'Starter solution uniting data-driven Banded Reports, inline SVG charts, Provable Multi-Step Wizard Forms, reusable Sub-Programs, and live PDF/DOCX/XLSX exports.',
    projectsSummary: [
      'Reporting.Analytics (EnterpriseSalesReport)',
      'Reporting.Forms (ProvableOnboardingForm, OfficePublisherSuite)'
    ],
    create: (name, description) => {
      const sln = createBlankSolutionShell(name, description || 'Reporting & Provable Forms Starter');
      const rptProj = addProjectShell(sln, 'Reporting.Analytics', {
        namespace: 'Reporting.Analytics',
        color: '#0f766e',
        description: 'Data-driven Banded Reports, Charts & Sub-Report Programs',
        folders: ['Reports']
      });
      const frmProj = addProjectShell(sln, 'Reporting.Forms', {
        namespace: 'Reporting.Forms',
        color: '#6366f1',
        description: 'Provable Multi-Step Wizard Forms & Office OpenXML Publishing',
        folders: ['Forms', 'Office'],
        references: [rptProj.id]
      });
      const rptMod = createModuleFromTemplate(sln, rptProj.id, 'banded_report_studio', 'EnterpriseSalesReport', 'Reports')!;
      const frmMod = createModuleFromTemplate(sln, frmProj.id, 'provable_wizard_form', 'ProvableOnboardingForm', 'Forms')!;
      const offMod = createModuleFromTemplate(sln, frmProj.id, 'office_openxml_suite', 'OfficePublisherSuite', 'Office')!;

      addWorkflowLink(sln, { fromModuleId: frmMod.id, fromPort: 'output', toModuleId: rptMod.id, toPort: 'input', kind: 'navigate', label: 'View Sales Report →', transition: 'slide' });
      addWorkflowLink(sln, { fromModuleId: rptMod.id, fromPort: 'output', toModuleId: offMod.id, toPort: 'input', kind: 'navigate', label: 'Export Office Pack →', transition: 'fade' });

      sln.activeModuleId = rptMod.id;
      sln.entryModuleId = rptMod.id;
      sln.scratchpads = [
        createScratchpadBoardFromTemplate(sln, 'connected_flow_harness', rptMod.id, 'Reports + Forms + Office Side-by-Side Lab')
      ];
      return sln;
    }
  },
  {
    id: 'enterprise_office_reporting_suite',
    name: 'Enterprise Reporting, Forms & Office OpenXML Suite',
    category: 'Showcase',
    badge: '3 Projects · 6 Modules · Banded Reports + Provable Forms + Word/Excel/PPTX/PDF',
    description:
      'Complete enterprise document engineering workspace uniting Shared Data ViewModels, Data-Driven Banded Reports, Provable Multi-Step Wizard Forms, genuine Word (.docx) / Excel (.xlsx) / PowerPoint (.pptx) / Vector PDF Publishers, Office Ribbon Chrome, Flow Navigation, and Scratchpad QA Boards.',
    projectsSummary: [
      'Enterprise.ViewModels (ReportingSessionVM)',
      'Enterprise.Reporting (SalesPerformanceReport, OnboardingWizardForm)',
      'Enterprise.Office (ExecutiveOfficeSuite, WordRibbonShell, RichProposalDoc)'
    ],
    create: (name, description) => {
      const sln = createBlankSolutionShell(name, description || 'Enterprise Reporting, Forms & Office OpenXML Suite');
      const vmProj = addProjectShell(sln, 'Enterprise.ViewModels', {
        namespace: 'Enterprise.VM',
        color: '#8b5cf6',
        description: 'Shared fiscal period, collection datasets & validation state ViewModels',
        folders: ['ViewModels']
      });
      const rptProj = addProjectShell(sln, 'Enterprise.Reporting', {
        namespace: 'Enterprise.Reporting',
        color: '#0f766e',
        description: 'Banded Reports, Sub-Reports & Provable Multi-Step Wizard Forms',
        folders: ['Reports', 'Forms'],
        references: [vmProj.id]
      });
      const offProj = addProjectShell(sln, 'Enterprise.Office', {
        namespace: 'Enterprise.Office',
        color: '#185abd',
        description: 'Full OpenXML Word/Excel/PowerPoint/PDF Suite, Ribbon Chrome & Rich Text Docs',
        folders: ['Office', 'Ribbon', 'Docs'],
        references: [vmProj.id, rptProj.id]
      });

      const vm = createModuleFromTemplate(sln, vmProj.id, 'state_store_vm', 'ReportingSessionVM', 'ViewModels')!;
      const rpt = createModuleFromTemplate(sln, rptProj.id, 'banded_report_studio', 'SalesPerformanceReport', 'Reports')!;
      const frm = createModuleFromTemplate(sln, rptProj.id, 'provable_wizard_form', 'OnboardingWizardForm', 'Forms')!;
      const off = createModuleFromTemplate(sln, offProj.id, 'office_openxml_suite', 'ExecutiveOfficeSuite', 'Office')!;
      const rib = createModuleFromTemplate(sln, offProj.id, 'ribbon_office_shell', 'WordRibbonShell', 'Ribbon')!;
      const doc = createModuleFromTemplate(sln, offProj.id, 'rich_doc_page', 'RichProposalDoc', 'Docs')!;

      addWorkflowLink(sln, { fromModuleId: vm.id, fromPort: 'output', toModuleId: rpt.id, toPort: 'input', kind: 'state_sync', label: 'Sync Fiscal Data' });
      addWorkflowLink(sln, { fromModuleId: vm.id, fromPort: 'output', toModuleId: frm.id, toPort: 'input', kind: 'state_sync', label: 'Sync Form State' });
      addWorkflowLink(sln, { fromModuleId: frm.id, fromPort: 'output', toModuleId: rpt.id, toPort: 'input', kind: 'navigate', label: 'Generate Report →', transition: 'slide' });
      addWorkflowLink(sln, { fromModuleId: rpt.id, fromPort: 'output', toModuleId: off.id, toPort: 'input', kind: 'navigate', label: 'Publish Office Pack →', transition: 'fade' });
      addWorkflowLink(sln, { fromModuleId: off.id, fromPort: 'output', toModuleId: doc.id, toPort: 'input', kind: 'dependency', label: 'Shared Rich Blocks' });
      addWorkflowLink(sln, { fromModuleId: rib.id, fromPort: 'output', toModuleId: off.id, toPort: 'input', kind: 'navigate', label: 'Open Office Publisher →', transition: 'slide' });

      sln.activeModuleId = rpt.id;
      sln.entryModuleId = rpt.id;
      sln.scratchpads = [
        createScratchpadBoardFromTemplate(sln, 'connected_flow_harness', rpt.id, 'Enterprise Reports + Forms + Office QA Board'),
        createScratchpadBoardFromTemplate(sln, 'responsive_trio', frm.id, 'Provable Wizard Responsive Trio')
      ];
      return sln;
    }
  },
  {
    id: 'physics_and_atomic_studio',
    name: 'Atomic Math, 2D Physics Engine & Primitives Showcase',
    category: 'Showcase',
    badge: '2 Projects · 3 Modules · Atomic Math -> Physics Engine + Cross-Domain Atoms',
    description: 'Reference architecture demonstrating LeanUI mandatory bottom-up stratification: Tier 0 Atomic Math & Primitives composing into Tier 1 Physics Forces/Bodies and Tier 2 Interactive Worlds.',
    projectsSummary: [
      'Simulation.Physics (AtomicPhysicsArena)',
      'Simulation.Primitives (AtomicPrimitivesLab, VectorCanvasView)'
    ],
    create: (name, description) => {
      const sln = createBlankSolutionShell(name, description || 'Atomic Math, 2D Physics Engine & Primitives Showcase');
      const phyProj = addProjectShell(sln, 'Simulation.Physics', {
        namespace: 'Simulation.Physics',
        color: '#f97316',
        description: 'Atomic Math DAGs, Force Fields, Rigid Bodies & 2D Physics World',
        folders: ['Simulation/Physics']
      });
      const atmProj = addProjectShell(sln, 'Simulation.Primitives', {
        namespace: 'Simulation.Primitives',
        color: '#06b6d4',
        description: 'Cross-Domain Atomic Primitives & 2D Drawing Context Programs',
        folders: ['Simulation/Atomic', 'Graphics/2D'],
        references: [phyProj.id]
      });
      const arena = createModuleFromTemplate(sln, phyProj.id, 'physics_math_engine', 'AtomicPhysicsArena', 'Simulation/Physics')!;
      const atoms = createModuleFromTemplate(sln, atmProj.id, 'atomic_primitives_lab', 'AtomicPrimitivesLab', 'Simulation/Atomic')!;
      const canvas = createModuleFromTemplate(sln, atmProj.id, 'draw_ctx_node_program', 'DrawCtxPrimitives', 'Graphics/2D')!;

      addWorkflowLink(sln, { fromModuleId: arena.id, fromPort: 'output', toModuleId: atoms.id, toPort: 'input', kind: 'navigate', label: 'Inspect Atomic Primitives →', transition: 'slide' });
      addWorkflowLink(sln, { fromModuleId: atoms.id, fromPort: 'output', toModuleId: canvas.id, toPort: 'input', kind: 'navigate', label: 'Open 2D DrawCmd Program →', transition: 'fade' });

      sln.activeModuleId = arena.id;
      sln.entryModuleId = arena.id;
      sln.scratchpads = [
        createScratchpadBoardFromTemplate(sln, 'connected_flow_harness', arena.id, 'Physics Engine & Atomic Primitives Lab')
      ];
      return sln;
    }
  },
  {
    id: 'custom_db_starter',
    name: 'Custom Data Sources & Visual Schema Starter (SQL + NoSQL)',
    category: 'Data & Cloud',
    badge: '2 Projects · Relational SQL + Document NoSQL · Virtual/Local/Init',
    description: 'Starter solution combining visual Relational SQL schemas (PostgreSQL/SQLite/Access) and Document NoSQL schemas (MongoDB/Firestore/DynamoDB) with live Virtual/Local stores.',
    projectsSummary: [
      'Data.Relational (CommerceRelationalDb)',
      'Data.Document (SaasDocumentDb)'
    ],
    create: (name, description) => {
      const sln = createBlankSolutionShell(name, description || 'Custom Data Sources & Visual Schema Starter');
      const relProj = addProjectShell(sln, 'Data.Relational', {
        namespace: 'Data.Relational',
        color: '#0f766e',
        description: 'Visual relational tables, FK cascades, CHECK constraints & SQL init builders',
        folders: ['Data/Relational']
      });
      const docProj = addProjectShell(sln, 'Data.Document', {
        namespace: 'Data.Document',
        color: '#7c3aed',
        description: 'Visual document collections, nested JSON paths & NoSQL init builders',
        folders: ['Data/Document'],
        references: [relProj.id]
      });
      const rel = createModuleFromTemplate(sln, relProj.id, 'visual_relational_db_schema', 'CommerceRelationalDb', 'Data/Relational')!;
      const doc = createModuleFromTemplate(sln, docProj.id, 'visual_document_nosql_schema', 'SaasDocumentDb', 'Data/Document')!;

      addWorkflowLink(sln, { fromModuleId: rel.id, fromPort: 'output', toModuleId: doc.id, toPort: 'input', kind: 'navigate', label: 'Switch to Document NoSQL →', transition: 'slide' });
      sln.activeModuleId = rel.id;
      sln.entryModuleId = rel.id;
      sln.scratchpads = [
        createScratchpadBoardFromTemplate(sln, 'connected_flow_harness', rel.id, 'Relational SQL + Document NoSQL Side-by-Side')
      ];
      return sln;
    }
  },
  {
    id: 'polyglot_data_platform_suite',
    name: 'Polyglot Data Platform (Relational SQL + NoSQL + Reports + Forms)',
    category: 'Showcase',
    badge: '3 Projects · 5 Modules · Custom Drivers + Virtual/Local DB + Reporting',
    description: 'Complete polyglot data platform uniting visual Relational SQL schemas, Document NoSQL collections, Clean Architecture DI/ORM, Banded Reporting, and Provable Forms.',
    projectsSummary: [
      'Platform.Data (RelationalCoreDb, DocumentCoreDb)',
      'Platform.Services (DomainOrmLayer)',
      'Platform.Apps (ExecutiveSalesReport, OnboardingWizard)'
    ],
    create: (name, description) => {
      const sln = createBlankSolutionShell(name, description || 'Polyglot Data Platform Suite');
      const dataProj = addProjectShell(sln, 'Platform.Data', {
        namespace: 'Platform.Data',
        color: '#0f766e',
        description: 'Visual Relational SQL & Document NoSQL custom data sources',
        folders: ['Data/Relational', 'Data/Document']
      });
      const svcProj = addProjectShell(sln, 'Platform.Services', {
        namespace: 'Platform.Services',
        color: '#6366f1',
        description: 'Domain models, ORM mappings & IoC services',
        folders: ['Services'],
        references: [dataProj.id]
      });
      const appProj = addProjectShell(sln, 'Platform.Apps', {
        namespace: 'Platform.Apps',
        color: '#2563eb',
        description: 'Banded Reports & Provable Forms wired to custom data sources',
        folders: ['Reports', 'Forms'],
        references: [dataProj.id, svcProj.id]
      });

      const rel = createModuleFromTemplate(sln, dataProj.id, 'visual_relational_db_schema', 'RelationalCoreDb', 'Data/Relational')!;
      const doc = createModuleFromTemplate(sln, dataProj.id, 'visual_document_nosql_schema', 'DocumentCoreDb', 'Data/Document')!;
      const svc = createModuleFromTemplate(sln, svcProj.id, 'state_store_vm', 'PlatformSessionVM', 'Services')!;
      const rpt = createModuleFromTemplate(sln, appProj.id, 'banded_report_studio', 'ExecutiveSalesReport', 'Reports')!;
      const frm = createModuleFromTemplate(sln, appProj.id, 'provable_wizard_form', 'OnboardingWizard', 'Forms')!;

      addWorkflowLink(sln, { fromModuleId: rel.id, fromPort: 'output', toModuleId: rpt.id, toPort: 'input', kind: 'dependency', label: 'SQL Tables → Report' });
      addWorkflowLink(sln, { fromModuleId: doc.id, fromPort: 'output', toModuleId: frm.id, toPort: 'input', kind: 'dependency', label: 'NoSQL Docs → Form' });
      addWorkflowLink(sln, { fromModuleId: rel.id, fromPort: 'output', toModuleId: doc.id, toPort: 'input', kind: 'navigate', label: 'Open NoSQL Workbench →', transition: 'fade' });
      addWorkflowLink(sln, { fromModuleId: svc.id, fromPort: 'output', toModuleId: rel.id, toPort: 'input', kind: 'state_sync', label: 'Sync DB Session' });

      sln.activeModuleId = rel.id;
      sln.entryModuleId = rel.id;
      sln.scratchpads = [
        createScratchpadBoardFromTemplate(sln, 'connected_flow_harness', rel.id, 'Polyglot SQL + NoSQL + Reporting QA Board')
      ];
      return sln;
    }
  },
  {
    id: 'universal_atomic_factory_suite',
    name: 'Universal Atomic Block Factory & CoW Cloning Suite',
    category: 'Architecture',
    badge: '2 Projects · 3 Atomic Modules',
    description: 'Large-scale Copy-on-Write Atomic Block architecture showcasing all 43 Tier 0 Atomic Primitives, immutable reference prototypes, and live cloned variants.',
    projectsSummary: [
      'AtomicFactory (Universal Atomic Block Factory & Copy-on-Write Clone Lab)',
      'PhysicsAndPrimitives (2D Physics Engine + Cross-Domain Atomic Primitives)'
    ],
    create: (name, description) => {
      const sln = createBlankSolutionShell(name, description || 'Universal Atomic Block Factory & Copy-on-Write Architecture');
      const facProj = addProjectShell(sln, 'AtomicFactory', {
        namespace: 'AtomicFactory',
        color: '#06b6d4',
        description: 'Universal Copy-on-Write Atomic Block Prototypes & Cloned Variants',
        folders: ['Factory', 'Prototypes']
      });
      const physProj = addProjectShell(sln, 'PhysicsAndPrimitives', {
        namespace: 'PhysicsAtoms',
        color: '#f97316',
        description: 'Atomic Math, 2D Physics & Cross-Domain Primitives',
        folders: ['Physics'],
        references: [facProj.id]
      });
      const fac = createModuleFromTemplate(sln, facProj.id, 'atomic_block_factory_module', 'AtomicBlockFactory', 'Factory')!;
      const phys = createModuleFromTemplate(sln, physProj.id, 'atomic_physics_engine', 'PhysicsEngineLab', 'Physics')!;
      const prims = createModuleFromTemplate(sln, physProj.id, 'atomic_primitives_lab', 'CrossDomainAtomsLab', 'Physics')!;

      addWorkflowLink(sln, { fromModuleId: fac.id, fromPort: 'output', toModuleId: phys.id, toPort: 'input', kind: 'dependency', label: 'Atomic Prototypes → Physics' });
      addWorkflowLink(sln, { fromModuleId: fac.id, fromPort: 'output', toModuleId: prims.id, toPort: 'input', kind: 'navigate', label: 'Inspect Atomic Lab →', transition: 'fade' });

      sln.activeModuleId = fac.id;
      sln.entryModuleId = fac.id;
      sln.scratchpads = [
        createScratchpadBoardFromTemplate(sln, 'ab_comparison', fac.id, 'Original Reference vs CoW Cloned Block A/B Board')
      ];
      return sln;
    }
  },
  {
    id: 'dcs_scada_plant_starter',
    name: 'Industrial DCS / SCADA Plant Starter',
    category: 'Architecture',
    badge: '2 Projects · 2 DCS Modules',
    description: 'Multi-mimic ISA-101 DCS Operator Workstation with open/closed PID loops, SIL-3 safety interlocks, ISA-18.2 alarms & SCADA Swinging-Door Historian.',
    projectsSummary: [
      'ProcessControl (DCS Control Room — 4 Mimics, Cascade & Open/Closed Loops)',
      'TelemetryHistorian (SCADA Multi-Pen Trends & SDT Historian)'
    ],
    create: (name, description) => {
      const sln = createBlankSolutionShell(name, description || 'Industrial DCS / SCADA / HMI Control System');
      const dcsProj = addProjectShell(sln, 'ProcessControl', {
        namespace: 'ProcessControl',
        color: '#0ea5e9',
        description: 'ISA-101 DCS Control Room & Open/Closed PID Loops',
        folders: ['DCS/ControlRoom']
      });
      const telProj = addProjectShell(sln, 'TelemetryHistorian', {
        namespace: 'Telemetry',
        color: '#0284c7',
        description: 'SCADA Multi-Pen Trend Recorder & Swinging-Door Historian',
        folders: ['SCADA/Telemetry'],
        references: [dcsProj.id]
      });
      const room = createModuleFromTemplate(sln, dcsProj.id, 'dcs_control_room_console', 'Unit100ControlRoom', 'DCS/ControlRoom')!;
      const tel = createModuleFromTemplate(sln, telProj.id, 'scada_telemetry_historian_view', 'Station04Telemetry', 'SCADA/Telemetry')!;
      addWorkflowLink(sln, { fromModuleId: room.id, fromPort: 'output', toModuleId: tel.id, toPort: 'input', kind: 'navigate', label: 'Open SCADA Historian Trends →', transition: 'fade' });
      sln.activeModuleId = room.id;
      sln.entryModuleId = room.id;
      sln.scratchpads = [createScratchpadBoardFromTemplate(sln, 'responsive_trio', room.id, 'DCS Operator Workstation Responsive QA')];
      return sln;
    }
  },
  {
    id: 'enterprise_dcs_scada_platform',
    name: 'Enterprise DCS / SCADA + Reporting & Data Platform',
    category: 'Showcase',
    badge: '3 Projects · 4 Industrial Modules',
    description: 'Full plant-wide industrial automation suite combining ISA-101 DCS Control Room, SCADA Historian Trends, Custom Relational DB Archive & Executive Plant Reporting.',
    projectsSummary: [
      'PlantAutomation (DCS Control Room + SCADA Telemetry)',
      'HistorianDatabase (Custom Relational SQL Archive)',
      'OperationsReports (Banded Shift & Batch PDF/Office Reports)'
    ],
    create: (name, description) => {
      const sln = createBlankSolutionShell(name, description || 'Enterprise DCS/SCADA Automation & Historian Platform');
      const autoProj = createProjectFromTemplate(sln, 'dcs_scada_control_layer', 'PlantAutomation', { namespace: 'PlantAuto', color: '#0ea5e9' });
      const dbProj = addProjectShell(sln, 'HistorianDatabase', {
        namespace: 'HistDb',
        color: '#0f766e',
        description: 'Relational SQL Batch & Alarm Archive',
        folders: ['Data'],
        references: [autoProj.id]
      });
      const rptProj = addProjectShell(sln, 'OperationsReports', {
        namespace: 'OpsReports',
        color: '#2563eb',
        description: 'Shift Summary & Compliance Reports',
        folders: ['Reports'],
        references: [autoProj.id, dbProj.id]
      });
      const dbMod = createModuleFromTemplate(sln, dbProj.id, 'visual_relational_db_schema', 'PlantBatchArchiveDb', 'Data')!;
      const rptMod = createModuleFromTemplate(sln, rptProj.id, 'banded_report_studio', 'ShiftProductionReport', 'Reports')!;
      const room = autoProj.modules[0];
      if (room) {
        addWorkflowLink(sln, { fromModuleId: room.id, fromPort: 'output', toModuleId: dbMod.id, toPort: 'input', kind: 'dependency', label: 'Archive Batch Telemetry' });
        addWorkflowLink(sln, { fromModuleId: dbMod.id, fromPort: 'output', toModuleId: rptMod.id, toPort: 'input', kind: 'dependency', label: 'SQL Archive → Shift Report' });
      }
      sln.activeModuleId = room?.id || dbMod.id;
      sln.entryModuleId = room?.id || dbMod.id;
      sln.scratchpads = [createScratchpadBoardFromTemplate(sln, 'connected_flow_harness', room?.id || dbMod.id, 'Plant-Wide DCS + DB + Reporting QA')];
      return sln;
    }
  },
  {
    id: 'webgpu_shader_ui_starter',
    name: 'WebGPU Shader & UI Pipeline Studio Starter',
    category: 'Starter',
    badge: '1 Project · 2 GPU Modules',
    description: 'Turnkey WGSL-first GPU shader suite pairing live Vertex/Pixel UI Pipeline effects with a @compute Verlet Physics Particle workbench.',
    projectsSummary: ['GpuShaders (ShaderUiSurface + GpuComputeLab)'],
    create: (name, description) => {
      const sln = createBlankSolutionShell(name, description || 'WebGPU / WebGL2 Shader & UI Pipeline Suite');
      const proj = createProjectFromTemplate(sln, 'gpu_shader_ui_pipeline_layer', 'GpuShaders', { namespace: 'GpuShaders', color: '#a855f7' });
      const uiMod = proj.modules[0];
      const compMod = proj.modules[1];
      if (uiMod && compMod) {
        addWorkflowLink(sln, { fromModuleId: uiMod.id, fromPort: 'output', toModuleId: compMod.id, toPort: 'input', kind: 'navigate', label: 'Open @compute Physics Lab →', transition: 'fade' });
      }
      sln.activeModuleId = uiMod.id;
      sln.entryModuleId = uiMod.id;
      sln.scratchpads = [createScratchpadBoardFromTemplate(sln, 'responsive_trio', uiMod.id, 'WebGPU UI Shader Responsive QA')];
      return sln;
    }
  },
  {
    id: 'gpu_physics_and_3d_engine_suite',
    name: 'Full GPU Compute, Physics Engine & 3D Graphics Suite',
    category: 'Showcase',
    badge: '2 Projects · 3 GPU/Physics Modules',
    description: 'End-to-end verified graphics & simulation stack combining WebGPU Compute/Vertex/Pixel shaders, Atomic 2D Physics Engine & 3D WebGL CAD viewport.',
    projectsSummary: [
      'GpuShaders (WebGPU UI Surface + @compute Particle Lab)',
      'PhysicsCore (Atomic Math & 2D Verlet Physics Engine)'
    ],
    create: (name, description) => {
      const sln = createBlankSolutionShell(name, description || 'Full GPU Shader, Compute & Physics Engine Platform');
      const gpuProj = createProjectFromTemplate(sln, 'gpu_shader_ui_pipeline_layer', 'GpuShaders', { namespace: 'GpuShaders', color: '#a855f7' });
      const physProj = addProjectShell(sln, 'PhysicsCore', {
        namespace: 'PhysicsCore',
        color: '#f97316',
        description: 'Atomic Math & Verified 2D Physics Engine',
        folders: ['Simulation'],
        references: [gpuProj.id]
      });
      const physMod = createModuleFromTemplate(sln, physProj.id, 'physics_engine_world', 'VerletPhysicsWorld', 'Simulation')!;
      const compMod = gpuProj.modules[1] || gpuProj.modules[0];
      if (compMod) {
        addWorkflowLink(sln, { fromModuleId: physMod.id, fromPort: 'output', toModuleId: compMod.id, toPort: 'input', kind: 'dependency', label: 'Sync Physics Forces → @compute' });
      }
      sln.activeModuleId = gpuProj.modules[0].id;
      sln.entryModuleId = gpuProj.modules[0].id;
      sln.scratchpads = [createScratchpadBoardFromTemplate(sln, 'connected_flow_harness', gpuProj.modules[0].id, 'GPU Shaders + Physics QA')];
      return sln;
    }
  },
  {
    id: 'matrix_dynsys_engineering_suite',
    name: 'Matrix Engine + Dynamic Systems Model-Based Design Suite',
    category: 'Showcase',
    badge: '1 Project · 3 Matrix/Dynamic-Systems Modules',
    description: 'Complete hardware-accelerated Matrix Engine (Command Window REPL, Linear Algebra, FFT, WebGPU GEMM) + Dynamic Systems ODE45 Closed-Loop Control & Scope Suite.',
    projectsSummary: [
      'MatrixDynSys (MatrixWorkbench + DynSysControlLoop + ComputeGpuKernels)'
    ],
    tags: ['matrix', 'dynsys', 'webgpu', 'simd', 'ode45', 'control', 'fft'],
    create: (name, description) => {
      const sln = createBlankSolutionShell(name, description || 'Matrix Engine & Dynamic Systems Model-Based Design Suite');
      const proj = createProjectFromTemplate(sln, 'matrix_dynsys_compute_layer', 'MatrixDynSys', {
        namespace: 'MatrixDynSys',
        color: '#0ea5e9'
      });
      const matMod = proj.modules[0];
      const simMod = proj.modules[1];
      if (matMod && simMod) {
        addWorkflowLink(sln, {
          fromModuleId: matMod.id,
          fromPort: 'output',
          toModuleId: simMod.id,
          toPort: 'input',
          kind: 'navigate',
          label: 'Simulate in Dynamic Systems ODE45 →',
          transition: 'slide'
        });
      }
      sln.activeModuleId = matMod.id;
      sln.entryModuleId = matMod.id;
      sln.scratchpads = [createScratchpadBoardFromTemplate(sln, 'responsive_trio', matMod.id, 'Matrix & Dynamic Systems Responsive QA')];
      return sln;
    }
  },
  {
    id: 'matrix_gpu_dsp_and_control_lab',
    name: 'Hardware-Accelerated WebGPU Matrix Engine, Dynamic Systems & Physics Lab',
    category: 'Showcase',
    badge: '2 Projects · 5 GPU/Sim Modules',
    description: 'Full scientific computing platform uniting Matrix Engine + Dynamic Systems ODE45 Monte-Carlo sweeps with WebGPU Compute Shaders & Atomic 2D Physics.',
    projectsSummary: [
      'MatrixDynSys (Matrix Engine + Dynamic Systems Flight Control + GPU Kernels)',
      'GpuShaders (WebGPU UI Surface + @compute Particle Lab)'
    ],
    tags: ['matrix', 'dynsys', 'webgpu', 'compute', 'simd', 'physics', 'dsp'],
    create: (name, description) => {
      const sln = createBlankSolutionShell(name, description || 'Hardware-Accelerated WebGPU Matrix Engine, Dynamic Systems & Physics Lab');
      const matProj = createProjectFromTemplate(sln, 'matrix_dynsys_compute_layer', 'MatrixDynSys', {
        namespace: 'MatrixDynSys',
        color: '#0ea5e9'
      });
      const gpuProj = createProjectFromTemplate(sln, 'gpu_shader_ui_pipeline_layer', 'GpuShaders', {
        namespace: 'GpuShaders',
        color: '#a855f7',
        references: [matProj.id]
      });
      if (matProj.modules[1] && gpuProj.modules[1]) {
        addWorkflowLink(sln, {
          fromModuleId: matProj.modules[1].id,
          fromPort: 'output',
          toModuleId: gpuProj.modules[1].id,
          toPort: 'input',
          kind: 'dependency',
          label: 'Offload RK4 Batch → @compute'
        });
      }
      sln.activeModuleId = matProj.modules[0].id;
      sln.entryModuleId = matProj.modules[0].id;
      sln.scratchpads = [createScratchpadBoardFromTemplate(sln, 'connected_flow_harness', matProj.modules[0].id, 'Matrix Engine + GPU Compute QA')];
      return sln;
    }
  },
  {
    id: 'vector_design_product_studio',
    name: 'Vector Design System & Figma-Ready Product Studio',
    category: 'Design System',
    badge: '1 Project · 3 Vector Design Modules',
    description: 'Complete WYSIWYG Vector Design workspace with Auto-Layout SaaS Artboards, Master Component Variant Kit, Multi-Mode Variables, Heuristic Audit & 1-Click Figma Export.',
    projectsSummary: [
      'VectorDesign (SaaS Artboard + Atomic Component Kit + Semantic Variables)'
    ],
    tags: ['design', 'vector', 'autolayout', 'components', 'heuristics', 'figma'],
    create: (name, description) => {
      const sln = createBlankSolutionShell(name, description || 'Vector Design System & Figma-Ready Product Studio');
      const proj = createProjectFromTemplate(sln, 'vector_design_system_layer', 'VectorDesign', {
        namespace: 'VectorDesign',
        color: '#6366f1'
      });
      if (proj.modules[1] && proj.modules[0]) {
        addWorkflowLink(sln, {
          fromModuleId: proj.modules[1].id,
          fromPort: 'output',
          toModuleId: proj.modules[0].id,
          toPort: 'input',
          kind: 'dependency',
          label: 'Component Kit → Product Artboards'
        });
      }
      sln.activeModuleId = proj.modules[0].id;
      sln.entryModuleId = proj.modules[0].id;
      sln.scratchpads = [createScratchpadBoardFromTemplate(sln, 'responsive_trio', proj.modules[0].id, 'Design Artboards QA')];
      return sln;
    }
  },
  {
    id: 'verified_design_to_code_suite',
    name: 'End-to-End Verified Vector Design → ControlTemplates & React/Uno/Rust Suite',
    category: 'Design System',
    badge: '2 Projects · 5 Design & UI Modules',
    description: 'Unites WYSIWYG Vector Design Artboards & Figma Export with Lean 4 Verified ControlTemplates and multi-target production UI screens.',
    projectsSummary: [
      'VectorDesign (SaaS Artboard + Component Kit + Variables)',
      'CoreDesignSystem (Verified Design Portal + Templated Kit)'
    ],
    tags: ['design', 'figma', 'templates', 'wcag', 'lean4', 'codegen'],
    create: (name, description) => {
      const sln = createBlankSolutionShell(name, description || 'End-to-End Verified Vector Design to Production Code Suite');
      const vdProj = createProjectFromTemplate(sln, 'vector_design_system_layer', 'VectorDesign', {
        namespace: 'VectorDesign',
        color: '#6366f1'
      });
      const dsProj = createProjectFromTemplate(sln, 'design_system', 'CoreDesignSystem', {
        namespace: 'CoreDesignSystem',
        color: '#d946ef',
        references: [vdProj.id]
      });
      if (vdProj.modules[0] && dsProj.modules[0]) {
        addWorkflowLink(sln, {
          fromModuleId: vdProj.modules[0].id,
          fromPort: 'output',
          toModuleId: dsProj.modules[0].id,
          toPort: 'input',
          kind: 'navigate',
          label: 'Inspect Verified Production UI →',
          transition: 'fade'
        });
      }
      sln.activeModuleId = vdProj.modules[0].id;
      sln.entryModuleId = vdProj.modules[0].id;
      sln.scratchpads = [createScratchpadBoardFromTemplate(sln, 'connected_flow_harness', vdProj.modules[0].id, 'Design to Code QA')];
      return sln;
    }
  },
  {
    id: 'universal_e2e_ecommerce_testing_suite',
    name: 'Universal E2E E-Commerce Checkout Testing Suite (Selenium · Playwright · Cypress · Lean 4)',
    category: 'Testing & E2E',
    badge: '2 Projects · 3 Verified E2E & Proof Modules',
    description:
      'Complete e-commerce checkout solution compiled from one node graph into Selenium WebDriver 4, Playwright, Cypress, WebdriverIO, Puppeteer, TestCafe, Nightwatch & Appium 2 with Lean 4 stock & wallet conservation proofs.',
    projectsSummary: [
      'CheckoutApp (E-Commerce Checkout E2E Sandbox + Shopping Cart)',
      'CheckoutQA (Lean 4 Proof-Driven Verification & Cross-Browser E2E Specs)'
    ],
    tags: ['testing', 'e2e', 'selenium', 'playwright', 'cypress', 'lean4', 'checkout'],
    create: (name, description) => {
      const sln = createBlankSolutionShell(name, description || 'Universal E2E E-Commerce Checkout Testing Suite');
      const appProjId = uid('proj');
      const qaProjId = uid('proj');
      sln.projects.push(
        { id: appProjId, name: 'CheckoutApp', namespace: 'CheckoutApp', description: 'E-Commerce Checkout UI & Cart State Machine', color: '#2563eb', references: [], folders: ['Views/Checkout', 'Domain'], modules: [] },
        { id: qaProjId, name: 'CheckoutQA', namespace: 'CheckoutQA', description: 'Automated E2E, Visual Diff & Lean 4 Proof Suite', color: '#10b981', references: [appProjId], folders: ['Tests/Proofs'], modules: [] }
      );
      const checkoutMod = createModuleFromGraph(sln, appProjId, 'EcommerceCheckoutTesting', 'screen', 'Views/Checkout', clonePreset('e2e_ecommerce_checkout_testing'), { tags: ['e2e', 'checkout', 'selenium', 'playwright'] })!;
      const cartMod = createModuleFromGraph(sln, appProjId, 'CartDomain', 'domain', 'Domain', clonePreset('cart'), { tags: ['cart', 'invariant'] })!;
      const proofMod = createModuleFromGraph(sln, qaProjId, 'ProofLabQA', 'workflow', 'Tests/Proofs', clonePreset('lean_proof_driven_testing_lab'), { tags: ['lean4', 'fuzz', 'testing'] })!;
      addWorkflowLink(sln, { fromModuleId: checkoutMod.id, fromPort: 'output', toModuleId: cartMod.id, toPort: 'input', kind: 'state_sync', label: 'Sync Cart & Stock Invariants' });
      addWorkflowLink(sln, { fromModuleId: checkoutMod.id, fromPort: 'output', toModuleId: proofMod.id, toPort: 'input', kind: 'dependency', label: 'Verify Lean 4 Proof Obligations' });
      sln.activeModuleId = checkoutMod.id;
      sln.entryModuleId = checkoutMod.id;
      const now = new Date().toISOString();
      sln.testSuites = [{ id: uid('ts'), name: 'Checkout Universal E2E & Lean 4 Suite', description: 'Selenium, Playwright, Cypress & Lean 4 checkout tests', createdAt: now, updatedAt: now, scenarios: autoGenerateTestsForModule(checkoutMod.graph, { moduleId: checkoutMod.id, moduleName: checkoutMod.name }) }];
      return sln;
    }
  },
  {
    id: 'universal_e2e_auth_rbac_security_suite',
    name: 'Auth, MFA & RBAC Security E2E + Lean 4 Lockout Proof Suite',
    category: 'Testing & E2E',
    badge: '2 Projects · 2 Security & Access Modules',
    description:
      'Formally proved brute-force lockout, MFA verification, and RBAC privilege elevation solution with generated Selenium Grid 4, Playwright, and Cypress security E2E tests.',
    projectsSummary: [
      'IdentitySecurity (Auth/MFA/RBAC Security Gate)',
      'EnterprisePortal (Verified Access CRM + Role Matrix)'
    ],
    tags: ['testing', 'security', 'auth', 'rbac', 'selenium', 'playwright', 'lean4'],
    create: (name, description) => {
      const sln = createBlankSolutionShell(name, description || 'Auth, MFA & RBAC Security E2E + Lean 4 Proof Suite');
      const secProjId = uid('proj');
      const crmProjId = uid('proj');
      sln.projects.push(
        { id: secProjId, name: 'IdentitySecurity', namespace: 'IdentitySecurity', description: 'Auth Lockout & MFA RBAC Guard Machine', color: '#dc2626', references: [], folders: ['Security'], modules: [] },
        { id: crmProjId, name: 'EnterprisePortal', namespace: 'EnterprisePortal', description: 'Protected Enterprise CRM Workspace', color: '#7c3aed', references: [secProjId], folders: ['Views'], modules: [] }
      );
      const authMod = createModuleFromGraph(sln, secProjId, 'AuthRbacSecurityTesting', 'screen', 'Security', clonePreset('e2e_auth_rbac_security_testing'), { tags: ['security', 'auth', 'rbac', 'e2e'] })!;
      const crmMod = createModuleFromGraph(sln, crmProjId, 'AccessCrmScreen', 'screen', 'Views', clonePreset('access_crm'), { tags: ['crm', 'rbac'] })!;
      addWorkflowLink(sln, { fromModuleId: authMod.id, fromPort: 'output', toModuleId: crmMod.id, toPort: 'input', kind: 'navigate', label: 'Grant Verified Admin Session →', transition: 'fade' });
      sln.activeModuleId = authMod.id;
      sln.entryModuleId = authMod.id;
      const now = new Date().toISOString();
      sln.testSuites = [{ id: uid('ts'), name: 'Auth & RBAC Security E2E Suite', description: 'Lockout & MFA RBAC security verification suite', createdAt: now, updatedAt: now, scenarios: autoGenerateTestsForModule(authMod.graph, { moduleId: authMod.id, moduleName: authMod.name }) }];
      return sln;
    }
  },
  {
    id: 'appium_mobile_banking_e2e_suite',
    name: 'Appium 2 Mobile Banking E2E & Conservation-of-Funds Proof Suite',
    category: 'Testing & E2E',
    badge: '2 Projects · 2 Mobile & Hardware Modules',
    description:
      'Cross-platform iOS XCUITest & Android UiAutomator2 Appium 2 mobile banking solution with Lean 4 conservation-of-funds proofs (`checking + savings = reserve`) and hardware biometrics.',
    projectsSummary: [
      'MobileBanking (Appium 2 Transfer & Conservation Ledger)',
      'DevicePlatform (OS Hardware Biometrics & Mobile Sensors)'
    ],
    tags: ['appium', 'mobile', 'ios', 'android', 'banking', 'e2e', 'lean4'],
    create: (name, description) => {
      const sln = createBlankSolutionShell(name, description || 'Appium 2 Mobile Banking E2E & Lean 4 Conservation Proof Suite');
      const bankProjId = uid('proj');
      const hwProjId = uid('proj');
      sln.projects.push(
        { id: bankProjId, name: 'MobileBanking', namespace: 'MobileBanking', description: 'Mobile Banking Transfers with Conservation-of-Funds Proofs', color: '#059669', references: [hwProjId], folders: ['Mobile/Banking'], modules: [] },
        { id: hwProjId, name: 'DevicePlatform', namespace: 'DevicePlatform', description: 'Biometric & Mobile Sensor Abstraction Layer', color: '#0284c7', references: [], folders: ['Mobile/Hardware'], modules: [] }
      );
      const bankMod = createModuleFromGraph(sln, bankProjId, 'MobileBankingAppiumTesting', 'screen', 'Mobile/Banking', clonePreset('appium_mobile_banking_testing'), { tags: ['appium', 'ios', 'android', 'banking'] })!;
      const hwMod = createModuleFromGraph(sln, hwProjId, 'OsHardwareBiometrics', 'service', 'Mobile/Hardware', clonePreset('os_hardware_mobile_studio'), { tags: ['mobile', 'biometrics', 'hardware'] })!;
      addWorkflowLink(sln, { fromModuleId: hwMod.id, fromPort: 'output', toModuleId: bankMod.id, toPort: 'input', kind: 'event', label: 'Biometric Attestation Ready' });
      sln.activeModuleId = bankMod.id;
      sln.entryModuleId = bankMod.id;
      const now = new Date().toISOString();
      sln.testSuites = [{ id: uid('ts'), name: 'Appium 2 Mobile Banking E2E Suite', description: 'iOS XCUITest & Android UiAutomator2 conservation proof suite', createdAt: now, updatedAt: now, scenarios: autoGenerateTestsForModule(bankMod.graph, { moduleId: bankMod.id, moduleName: bankMod.name }) }];
      return sln;
    }
  },
  {
    id: 'visual_diff_design_system_qa_suite',
    name: 'Visual Raster Diff, UI/Logic Tree Diff & WCAG Design System QA Suite',
    category: 'Testing & E2E',
    badge: '2 Projects · 2 Visual Regression & Design Modules',
    description:
      'Automated pixel-diff, DOM/UI tree diff, Logic tree diff, and WCAG contrast verification suite across Desktop, Tablet, and Mobile viewports.',
    projectsSummary: [
      'DesignSystemQA (Visual Diff & WCAG Matrix)',
      'ComponentKit (Verified Atomic Design System)'
    ],
    tags: ['visual-diff', 'tree-diff', 'wcag', 'design-system', 'playwright', 'cypress'],
    create: (name, description) => {
      const sln = createBlankSolutionShell(name, description || 'Visual Diff & WCAG Design System QA Suite');
      const qaProjId = uid('proj');
      const kitProjId = uid('proj');
      sln.projects.push(
        { id: qaProjId, name: 'DesignSystemQA', namespace: 'DesignSystemQA', description: 'Visual Raster & Tree Regression Harness', color: '#9333ea', references: [kitProjId], folders: ['QA/Visual'], modules: [] },
        { id: kitProjId, name: 'ComponentKit', namespace: 'ComponentKit', description: 'Atomic Design System Component Library', color: '#6366f1', references: [], folders: ['Components'], modules: [] }
      );
      const visMod = createModuleFromGraph(sln, qaProjId, 'VisualDiffDesignSystemTesting', 'screen', 'QA/Visual', clonePreset('visual_diff_design_system_testing'), { tags: ['visual-diff', 'wcag', 'tree-diff'] })!;
      const kitMod = createModuleFromGraph(sln, kitProjId, 'DesignComponentKit', 'component', 'Components', clonePreset('design_component_kit_studio'), { tags: ['design-system', 'tokens'] })!;
      addWorkflowLink(sln, { fromModuleId: kitMod.id, fromPort: 'output', toModuleId: visMod.id, toPort: 'input', kind: 'dependency', label: 'Audit Visual & Tree Contracts' });
      sln.activeModuleId = visMod.id;
      sln.entryModuleId = visMod.id;
      const now = new Date().toISOString();
      sln.testSuites = [{ id: uid('ts'), name: 'Visual Diff & WCAG QA Suite', description: 'Desktop + Mobile pixel & UI/Logic tree diff suite', createdAt: now, updatedAt: now, scenarios: autoGenerateTestsForModule(visMod.graph, { moduleId: visMod.id, moduleName: visMod.name }) }];
      return sln;
    }
  },
  {
    id: 'lean_proof_driven_testing_workbench_suite',
    name: 'Lean 4 Proof-Driven Testing, Property Fuzzing & Universal E2E Workbench',
    category: 'Testing & E2E',
    badge: '2 Projects · 3 Formal Proof & Safety Modules',
    description:
      'Flagship formal verification + testing solution combining Lean 4 inductive invariant proofs, 250-run counterexample-shrinking property fuzzing, and 8-driver Universal E2E codegen.',
    projectsSummary: [
      'SafetyController (Lean 4 Proof-Driven Testing & Fuzz Lab)',
      'FormalSpecLibrary (Lean 4 Workbench + Bounded Counter Reference)'
    ],
    tags: ['lean4', 'formal-proofs', 'fuzzing', 'e2e', 'appium', 'selenium', 'playwright'],
    create: (name, description) => {
      const sln = createBlankSolutionShell(name, description || 'Lean 4 Proof-Driven Testing & Universal E2E Workbench');
      const labProjId = uid('proj');
      const specProjId = uid('proj');
      sln.projects.push(
        { id: labProjId, name: 'SafetyController', namespace: 'SafetyController', description: 'Pressure Interlock & SCRAM Formal Testing Lab', color: '#0d9488', references: [specProjId], folders: ['Safety/Lab'], modules: [] },
        { id: specProjId, name: 'FormalSpecLibrary', namespace: 'FormalSpecLibrary', description: 'Reusable Lean 4 Theorem & Counter Specifications', color: '#4f46e5', references: [], folders: ['Proofs', 'Examples'], modules: [] }
      );
      const labMod = createModuleFromGraph(sln, labProjId, 'LeanProofDrivenTestingLab', 'screen', 'Safety/Lab', clonePreset('lean_proof_driven_testing_lab'), { tags: ['lean4', 'proofs', 'fuzzing', 'safety'] })!;
      const wbMod = createModuleFromGraph(sln, specProjId, 'LeanWorkbench', 'workflow', 'Proofs', clonePreset('lean_workbench'), { tags: ['lean4', 'theorems'] })!;
      const cntMod = createModuleFromGraph(sln, specProjId, 'BoundedCounterRef', 'screen', 'Examples', clonePreset('counter'), { tags: ['counter', 'reference'] })!;
      addWorkflowLink(sln, { fromModuleId: labMod.id, fromPort: 'output', toModuleId: wbMod.id, toPort: 'input', kind: 'dependency', label: 'Export Lean 4 Scenario Theorems' });
      sln.activeModuleId = labMod.id;
      sln.entryModuleId = labMod.id;
      const now = new Date().toISOString();
      sln.testSuites = [{ id: uid('ts'), name: 'Lean 4 Proof-Driven Safety Testing Suite', description: 'Formal invariant proofs + 250-run fuzz + 8-driver E2E suite', createdAt: now, updatedAt: now, scenarios: autoGenerateTestsForModule(labMod.graph, { moduleId: labMod.id, moduleName: labMod.name }) }];
      return sln;
    }
  },
  {
    id: 'llvm_ir_compiler_pipeline_suite',
    name: 'Raw LLVM IR SSA, Optimization Pass Pipeline & Formal Proof Suite',
    category: 'Formal Proofs',
    badge: '2 Projects · 3 LLVM IR & Proof Modules',
    description:
      'Compiles declarative state machines into raw LLVM 18+/21 IR (.ll) with opaque pointers, SSA verification, CFG visualization, pass pipelines (mem2reg/constprop/dce/simplifycfg), C11 FFI bridge, and Lean 4 equivalence proofs.',
    projectsSummary: [
      'LlvmCompilerCore (Raw LLVM IR SSA & Pass Workbench + Multi-Arch Kernel)',
      'FormalSpecBridge (Lean 4 Theorem Prover Equivalence Specs)'
    ],
    tags: ['llvm', 'llvm-ir', 'ssa', 'cfg', 'passes', 'clang', 'lean4'],
    create: (name, description) => {
      const sln = createBlankSolutionShell(name, description || 'Raw LLVM IR SSA & Optimization Pass Pipeline Suite');
      const llvmProjId = uid('proj');
      const specProjId = uid('proj');
      sln.projects.push(
        { id: llvmProjId, name: 'LlvmCompilerCore', namespace: 'LlvmCompilerCore', description: 'Raw LLVM IR SSA & Optimization Modules', color: '#0ea5e9', references: [specProjId], folders: ['IR/Pipelines', 'IR/Kernels'], modules: [] },
        { id: specProjId, name: 'FormalSpecBridge', namespace: 'FormalSpecBridge', description: 'Lean 4 Invariant Proofs for LLVM IR Modules', color: '#4f46e5', references: [], folders: ['Proofs'], modules: [] }
      );
      const wbMod = createModuleFromGraph(sln, llvmProjId, 'LlvmIrCompilerWorkbench', 'screen', 'IR/Pipelines', clonePreset('llvm_ir_compiler_workbench'), { tags: ['llvm-ir', 'ssa', 'passes'] })!;
      const kernMod = createModuleFromGraph(sln, llvmProjId, 'LlvmIrMultiArchKernel', 'service', 'IR/Kernels', clonePreset('llvm_ir_wasm_native_kernel'), { tags: ['llvm-ir', 'wasm32', 'simd'] })!;
      const leanMod = createModuleFromGraph(sln, specProjId, 'LeanWorkbench', 'workflow', 'Proofs', clonePreset('lean_workbench'), { tags: ['lean4', 'proofs'] })!;
      addWorkflowLink(sln, { fromModuleId: wbMod.id, fromPort: 'output', toModuleId: kernMod.id, toPort: 'input', kind: 'dependency', label: 'Lower Optimized SSA → Kernel' });
      addWorkflowLink(sln, { fromModuleId: wbMod.id, fromPort: 'output', toModuleId: leanMod.id, toPort: 'input', kind: 'dependency', label: 'Verify Lean 4 Invariant Soundness' });
      sln.activeModuleId = wbMod.id;
      sln.entryModuleId = wbMod.id;
      const now = new Date().toISOString();
      sln.testSuites = [{ id: uid('ts'), name: 'LLVM IR SSA & Proof Verification Suite', description: 'LLVM lit/FileCheck + Clang FFI + Lean 4 proofs', createdAt: now, updatedAt: now, scenarios: autoGenerateTestsForModule(wbMod.graph, { moduleId: wbMod.id, moduleName: wbMod.name }) }];
      return sln;
    }
  },
  {
    id: 'llvm_ir_embedded_wasm_kernel_suite',
    name: 'LLVM IR Zero-Alloc Native (x86_64/ARM64/RISC-V) & WASM32 Kernel Suite',
    category: 'Architecture',
    badge: '2 Projects · 2 Multi-Arch Kernel Modules',
    description:
      'Zero-allocation ring buffer and SIMD vector kernel compiled directly to raw LLVM IR (.ll), targeting x86_64 Linux, ARM64 macOS, Windows MSVC, RISC-V 64, and standalone WebAssembly (wasm32) from one verified graph.',
    projectsSummary: [
      'NativeKernel (Zero-Alloc Ring Buffer & SIMD LLVM IR)',
      'VerificationHarness (Safety Interlock & Fuzz Testing Lab)'
    ],
    tags: ['llvm', 'llvm-ir', 'wasm32', 'arm64', 'riscv64', 'simd', 'embedded'],
    create: (name, description) => {
      const sln = createBlankSolutionShell(name, description || 'LLVM IR Multi-Arch Native & WASM32 Kernel Suite');
      const kernProjId = uid('proj');
      const qaProjId = uid('proj');
      sln.projects.push(
        { id: kernProjId, name: 'NativeKernel', namespace: 'NativeKernel', description: 'Multi-Arch Native & WASM32 LLVM IR Kernel', color: '#0284c7', references: [], folders: ['Kernel'], modules: [] },
        { id: qaProjId, name: 'VerificationHarness', namespace: 'VerificationHarness', description: 'Formal Proof & Fuzz Verification Harness', color: '#0d9488', references: [kernProjId], folders: ['QA'], modules: [] }
      );
      const kernMod = createModuleFromGraph(sln, kernProjId, 'LlvmIrMultiArchKernel', 'screen', 'Kernel', clonePreset('llvm_ir_wasm_native_kernel'), { tags: ['llvm-ir', 'wasm32', 'simd', 'kernel'] })!;
      const qaMod = createModuleFromGraph(sln, qaProjId, 'SafetyFuzzLab', 'workflow', 'QA', clonePreset('lean_proof_driven_testing_lab'), { tags: ['lean4', 'fuzz', 'testing'] })!;
      addWorkflowLink(sln, { fromModuleId: kernMod.id, fromPort: 'output', toModuleId: qaMod.id, toPort: 'input', kind: 'dependency', label: 'Fuzz & Prove Ring Buffer Bounds' });
      sln.activeModuleId = kernMod.id;
      sln.entryModuleId = kernMod.id;
      const now = new Date().toISOString();
      sln.testSuites = [{ id: uid('ts'), name: 'LLVM IR Multi-Arch Kernel Test Suite', description: 'Native & WASM32 bounds + SIMD + Lean 4 verification', createdAt: now, updatedAt: now, scenarios: autoGenerateTestsForModule(kernMod.graph, { moduleId: kernMod.id, moduleName: kernMod.name }) }];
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
