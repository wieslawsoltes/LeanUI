import type { PresetDefinition } from '../types.js';

export const VERIFIED_TEMPLATES_PRESET: PresetDefinition = {
  key: 'verified_templates',
  label: 'Verified Control Templates (Proofs + Multi-Root)',
  title: 'VerifiedTemplatesStudio',
  nodes: [
    /* Design System: Resource Dictionary, WCAG AA Style & Multi-Root ControlTemplates */
    {
      id: 'res_verified',
      category: 'design',
      kind: 'resource',
      name: 'VerifiedTokens',
      locales: ['en', 'de'],
      entries: [
        { key: 'panelTitle', kind: 'string', values: { en: 'Verified Safety Monitor', de: 'Verifizierter Sicherheitsmonitor' } },
        { key: 'statusSub', kind: 'string', values: { en: 'Proved ControlTemplates + WCAG AA + Invariants', de: 'Bewiesene Vorlagen + WCAG AA + Invarianten' } },
        { key: 'boostCta', kind: 'string', values: { en: 'Boost Health (+10)', de: 'Stabilität +10' } },
        { key: 'resetCta', kind: 'string', values: { en: 'Reset Baseline', de: 'Zurücksetzen' } }
      ],
      tokens: [
        { key: 'surfaceBg', kind: 'color', value: '#f8fafc', darkValue: '#161b26', description: 'Card surface background' },
        { key: 'surfaceFg', kind: 'color', value: '#0f172a', darkValue: '#f1f5f9', description: 'Primary surface ink' },
        { key: 'brandAccent', kind: 'color', value: '#2563eb', darkValue: '#38bdf8', description: 'Primary interactive accent' },
        { key: 'okAccent', kind: 'color', value: '#059669', darkValue: '#10b981', description: 'Verified safe accent' },
        { key: 'cardRadius', kind: 'radius', value: '12px', description: 'Control root corner radius' }
      ],
      x: 40,
      y: 40
    },
    {
      id: 'sty_verified',
      category: 'design',
      kind: 'style',
      name: 'VerifiedSurface',
      tokenName: 'verifiedSurface',
      bgHex: '#0f172a',
      fgHex: '#f8fafc',
      accentHex: '#38bdf8',
      borderHex: '#334155',
      radiusPx: 10,
      paddingPx: 14,
      fontSizePx: 14,
      minContrastX10: 70,
      x: 40,
      y: 230
    },
    {
      id: 'tpl_status_card',
      category: 'design',
      kind: 'control_template',
      name: 'StatusCardTemplate',
      templateName: 'StatusCard',
      targetKind: 'card',
      rootContainer: 'card',
      rootGapPx: 8,
      rootAlign: 'stretch',
      rootBg: '{res:surfaceBg}',
      rootFg: '{res:surfaceFg}',
      rootBorder: '{res:brandAccent}',
      rootRadius: '{res:cardRadius}',
      rootPadding: '14px',
      description: 'Elevated Card-root ControlTemplate with ContentPresenter slot and hover trigger',
      props: [
        { name: 'title', propType: 'String', defaultValue: '{res:panelTitle}' },
        { name: 'badge', propType: 'String', defaultValue: 'PROVED' },
        { name: 'subtitle', propType: 'String', defaultValue: '{res:statusSub}' }
      ],
      parts: [
        { id: 'vtc_title', kind: 'text', text: '{tpl:title}', fg: '{res:surfaceFg}', fontSize: '15px' },
        { id: 'vtc_badge', kind: 'badge', text: '{tpl:badge}', bg: '{res:okAccent}', fg: '#ffffff' },
        { id: 'vtc_sub', kind: 'text', text: '{tpl:subtitle}', fg: '{res:surfaceFg}', fontSize: '12px' },
        { id: 'vtc_slot', kind: 'content_presenter', padding: '6px 0 0 0' }
      ],
      stateTriggers: [
        { state: 'hover', border: '{res:okAccent}' },
        { state: 'disabled', opacity: 0.5 }
      ],
      x: 360,
      y: 40
    },
    {
      id: 'tpl_metric_grid',
      category: 'design',
      kind: 'control_template',
      name: 'MetricGridTemplate',
      templateName: 'MetricGridTile',
      targetKind: 'stat',
      rootContainer: 'grid',
      rootColumns: 2,
      rootGapPx: 8,
      rootAlign: 'center',
      rootBg: '{res:surfaceBg}',
      rootFg: '{res:surfaceFg}',
      rootRadius: '{res:cardRadius}',
      rootPadding: '10px',
      description: '2-column Grid-root ControlTemplate binding resources & dynamic telemetry',
      props: [
        { name: 'label', propType: 'String', defaultValue: 'Health Score' },
        { name: 'tag', propType: 'String', defaultValue: 'WCAG AAA' }
      ],
      parts: [
        { id: 'vtg_lbl', kind: 'text', text: '{tpl:label}', fg: '{res:surfaceFg}', fontSize: '13px' },
        { id: 'vtg_tag', kind: 'badge', text: '{tpl:tag}', bg: '{res:brandAccent}', fg: '#ffffff' }
      ],
      stateTriggers: [{ state: 'hover', border: '{res:brandAccent}' }],
      templateSpecGraph: {
        title: 'MetricGridTile',
        nodes: [
          { id: 'mgt_p_lbl', category: 'template', kind: 'tpl_prop', name: 'label', propName: 'label', propType: 'String', defaultValue: 'Health Score', sampleValue: 'Active Audits: 3 / 10', x: 40, y: 60 },
          { id: 'mgt_p_tag', category: 'template', kind: 'tpl_prop', name: 'tag', propName: 'tag', propType: 'String', defaultValue: 'WCAG AAA', sampleValue: 'GRID ROOT', x: 40, y: 220 },
          { id: 'mgt_r_bg', category: 'template', kind: 'tpl_resource', name: 'surfaceBg', resourceKey: 'surfaceBg', x: 40, y: 380 },
          { id: 'mgt_r_fg', category: 'template', kind: 'tpl_resource', name: 'surfaceFg', resourceKey: 'surfaceFg', x: 40, y: 520 },
          {
            id: 'mgt_root',
            category: 'template',
            kind: 'tpl_root',
            name: 'MetricGridTile',
            templateName: 'MetricGridTile',
            targetKind: 'stat',
            rootContainer: 'grid',
            rootColumns: 2,
            rootGapPx: 8,
            rootAlign: 'center',
            rootBg: '{res:surfaceBg}',
            rootFg: '{res:surfaceFg}',
            rootRadius: '{res:cardRadius}',
            rootPadding: '10px',
            x: 340,
            y: 180
          },
          {
            id: 'mgt_vw_stat',
            category: 'view',
            kind: 'stat',
            name: 'AuditStat',
            label: '{tpl:label}',
            staticValue: '{checks}',
            unit: '/ 10',
            trend: 'up',
            x: 680,
            y: 80
          },
          {
            id: 'mgt_vw_badge',
            category: 'view',
            kind: 'badge',
            name: 'RootBadge',
            label: '{tpl:tag}',
            variant: 'info',
            x: 680,
            y: 260
          }
        ],
        edges: [
          { id: 'mgt_e1', fromNode: 'mgt_r_bg', fromPort: 'val', toNode: 'mgt_root', toPort: 'bg' },
          { id: 'mgt_e2', fromNode: 'mgt_r_fg', fromPort: 'val', toNode: 'mgt_root', toPort: 'fg' },
          { id: 'mgt_e3', fromNode: 'mgt_root', fromPort: 'children', toNode: 'mgt_vw_stat', toPort: 'parent' },
          { id: 'mgt_e4', fromNode: 'mgt_root', fromPort: 'children', toNode: 'mgt_vw_badge', toPort: 'parent' },
          { id: 'mgt_e5', fromNode: 'mgt_p_tag', fromPort: 'val', toNode: 'mgt_vw_badge', toPort: 'text' }
        ]
      },
      x: 360,
      y: 230
    },
    {
      id: 'tpl_action_btn',
      category: 'design',
      kind: 'control_template',
      name: 'ActionButtonTemplate',
      templateName: 'VerifiedActionButton',
      targetKind: 'button',
      rootContainer: 'button',
      rootGapPx: 6,
      rootAlign: 'center',
      rootBg: '{res:brandAccent}',
      rootFg: '#ffffff',
      rootRadius: '{res:cardRadius}',
      rootPadding: '10px 14px',
      description: 'Semantic <button>-root ControlTemplate with hover & disabled visual triggers',
      props: [
        { name: 'cta', propType: 'String', defaultValue: '{res:boostCta}' },
        { name: 'tag', propType: 'String', defaultValue: 'HOARE SAFE' }
      ],
      parts: [
        { id: 'vtb_tag', kind: 'badge', text: '{tpl:tag}', bg: '{res:okAccent}', fg: '#ffffff' },
        { id: 'vtb_txt', kind: 'text', text: '{tpl:cta}', fg: '#ffffff', fontSize: '13px' }
      ],
      stateTriggers: [
        { state: 'hover', bg: '{res:okAccent}' },
        { state: 'disabled', opacity: 0.45 }
      ],
      x: 360,
      y: 410
    },

    /* Formal Verification & ViewModel Layer */
    {
      id: 'lthm_boost_safe',
      category: 'lean',
      kind: 'lean_theorem',
      name: 'boostHealth_bounded',
      declKind: 'theorem',
      params: '(h : Nat)',
      statement: 'min 100 (h + 10) ≤ 100',
      proofMode: 'tactic',
      tactics: 'omega',
      description: 'Proves bounded health increments never exceed 100%',
      x: 40,
      y: 420
    },
    {
      id: 'st_health',
      category: 'viewmodel',
      kind: 'state',
      name: 'health',
      leanType: 'Nat',
      initValue: '70',
      x: 40,
      y: 600
    },
    {
      id: 'st_checks',
      category: 'viewmodel',
      kind: 'state',
      name: 'checks',
      leanType: 'Nat',
      initValue: '3',
      x: 40,
      y: 760
    },
    {
      id: 'pred_at_max',
      category: 'viewmodel',
      kind: 'predicate',
      name: 'atMaxHealth',
      expr: 'health >= 100',
      x: 360,
      y: 600
    },
    {
      id: 'act_boost',
      category: 'viewmodel',
      kind: 'action',
      name: 'BoostHealth',
      expr: 'health = Math.min(100, health + 10); checks = Math.min(10, checks + 1)',
      x: 360,
      y: 760
    },
    {
      id: 'act_reset',
      category: 'viewmodel',
      kind: 'action',
      name: 'ResetHealth',
      expr: 'health = 70; checks = 3',
      x: 360,
      y: 920
    },
    {
      id: 'inv_bounds',
      category: 'viewmodel',
      kind: 'invariant',
      name: 'healthAndChecksBounded',
      expr: 'health <= 100 && checks <= 10',
      x: 680,
      y: 600
    },
    {
      id: 'rule_hoare_boost',
      category: 'viewmodel',
      kind: 'proof_rule',
      name: 'boostPreservesBounds',
      ruleKind: 'transition',
      targetActionName: 'BoostHealth',
      preconditionExpr: 'health <= 100 && checks <= 10',
      expr: 'health <= 100 && checks <= 10',
      description: 'Hoare triple proving BoostHealth preserves safety bounds',
      x: 680,
      y: 760
    },
    {
      id: 'rule_view_max',
      category: 'viewmodel',
      kind: 'proof_rule',
      name: 'maxDisablesBoost',
      ruleKind: 'view_constraint',
      preconditionExpr: 'health >= 100',
      expr: 'atMaxHealth',
      description: 'View constraint proving Boost button disables at 100% health',
      x: 680,
      y: 920
    },

    /* Visual Layer: Multi-Root Templated Controls */
    {
      id: 'vw_root',
      category: 'view',
      kind: 'container',
      name: 'VerifiedRoot',
      tag: 'main',
      layout: 'col',
      styleVariant: 'card',
      x: 700,
      y: 120
    },
    {
      id: 'vw_tc_card',
      category: 'view',
      kind: 'templated_control',
      name: 'SafetyStatusCard',
      templateName: 'StatusCard',
      propValues: {
        title: '{res:panelTitle}',
        badge: 'LEAN 4 PROVED',
        subtitle: '{res:statusSub}'
      },
      ariaLabel: 'Verified safety monitor card',
      x: 1020,
      y: 60
    },
    {
      id: 'vw_slider',
      category: 'view',
      kind: 'slider',
      name: 'HealthSlider',
      label: 'System Health',
      min: 0,
      max: 100,
      step: 5,
      unit: '%',
      x: 1340,
      y: 40
    },
    {
      id: 'vw_prog',
      category: 'view',
      kind: 'progress',
      name: 'HealthBar',
      label: 'Verified Health Envelope',
      max: 100,
      showPercent: true,
      variant: 'emerald',
      x: 1340,
      y: 200
    },
    {
      id: 'vw_tc_grid',
      category: 'view',
      kind: 'templated_control',
      name: 'ChecksGridTile',
      templateName: 'MetricGridTile',
      propValues: {
        label: 'Active Audits: {checks} / 10',
        tag: 'GRID ROOT'
      },
      ariaLabel: 'Active audits grid tile',
      x: 1020,
      y: 260
    },
    {
      id: 'vw_tc_btn',
      category: 'view',
      kind: 'templated_control',
      name: 'BoostActionButton',
      templateName: 'VerifiedActionButton',
      propValues: {
        cta: '{res:boostCta}',
        tag: '<button> ROOT'
      },
      ariaLabel: 'Boost system health button',
      x: 1020,
      y: 440
    },
    {
      id: 'vw_btn_reset',
      category: 'view',
      kind: 'button',
      name: 'ResetBtn',
      label: 'Reset Baseline',
      variant: 'secondary',
      resourceKey: 'resetCta',
      x: 1020,
      y: 620
    }
  ],
  edges: [
    { id: 'vt_e1', fromNode: 'res_verified', fromPort: 'res', toNode: 'tpl_status_card', toPort: 'res' },
    { id: 'vt_e2', fromNode: 'res_verified', fromPort: 'res', toNode: 'tpl_metric_grid', toPort: 'res' },
    { id: 'vt_e3', fromNode: 'res_verified', fromPort: 'res', toNode: 'tpl_action_btn', toPort: 'res' },
    { id: 'vt_e4', fromNode: 'tpl_status_card', fromPort: 'template', toNode: 'vw_tc_card', toPort: 'template' },
    { id: 'vt_e5', fromNode: 'tpl_metric_grid', fromPort: 'template', toNode: 'vw_tc_grid', toPort: 'template' },
    { id: 'vt_e6', fromNode: 'tpl_action_btn', fromPort: 'template', toNode: 'vw_tc_btn', toPort: 'template' },
    { id: 'vt_e7', fromNode: 'res_verified', fromPort: 'res', toNode: 'vw_tc_card', toPort: 'res' },
    { id: 'vt_e8', fromNode: 'res_verified', fromPort: 'res', toNode: 'vw_tc_grid', toPort: 'res' },
    { id: 'vt_e9', fromNode: 'res_verified', fromPort: 'res', toNode: 'vw_tc_btn', toPort: 'res' },
    { id: 'vt_e10', fromNode: 'res_verified', fromPort: 'res', toNode: 'vw_btn_reset', toPort: 'res' },
    { id: 'vt_e11', fromNode: 'sty_verified', fromPort: 'style', toNode: 'vw_root', toPort: 'style' },
    { id: 'vt_e12', fromNode: 'vw_root', fromPort: 'children', toNode: 'vw_tc_card', toPort: 'parent' },
    { id: 'vt_e13', fromNode: 'vw_tc_card', fromPort: 'children', toNode: 'vw_slider', toPort: 'parent' },
    { id: 'vt_e14', fromNode: 'vw_tc_card', fromPort: 'children', toNode: 'vw_prog', toPort: 'parent' },
    { id: 'vt_e15', fromNode: 'vw_root', fromPort: 'children', toNode: 'vw_tc_grid', toPort: 'parent' },
    { id: 'vt_e16', fromNode: 'vw_root', fromPort: 'children', toNode: 'vw_tc_btn', toPort: 'parent' },
    { id: 'vt_e17', fromNode: 'vw_root', fromPort: 'children', toNode: 'vw_btn_reset', toPort: 'parent' },
    { id: 'vt_e18', fromNode: 'st_health', fromPort: 'val', toNode: 'vw_slider', toPort: 'value' },
    { id: 'vt_e19', fromNode: 'st_health', fromPort: 'val', toNode: 'vw_prog', toPort: 'value' },
    { id: 'vt_e20', fromNode: 'st_health', fromPort: 'val', toNode: 'pred_at_max', toPort: 'in' },
    { id: 'vt_e21', fromNode: 'st_health', fromPort: 'val', toNode: 'inv_bounds', toPort: 'check' },
    { id: 'vt_e22', fromNode: 'st_checks', fromPort: 'val', toNode: 'inv_bounds', toPort: 'check' },
    { id: 'vt_e23', fromNode: 'pred_at_max', fromPort: 'out', toNode: 'vw_tc_btn', toPort: 'disabled' },
    { id: 'vt_e24', fromNode: 'vw_tc_btn', fromPort: 'onClick', toNode: 'act_boost', toPort: 'trigger' },
    { id: 'vt_e25', fromNode: 'vw_btn_reset', fromPort: 'onClick', toNode: 'act_reset', toPort: 'trigger' },
    { id: 'vt_e26', fromNode: 'act_boost', fromPort: 'effect', toNode: 'st_health', toPort: 'mutate' },
    { id: 'vt_e27', fromNode: 'act_boost', fromPort: 'effect', toNode: 'st_checks', toPort: 'mutate' },
    { id: 'vt_e28', fromNode: 'act_reset', fromPort: 'effect', toNode: 'st_health', toPort: 'mutate' },
    { id: 'vt_e29', fromNode: 'act_reset', fromPort: 'effect', toNode: 'st_checks', toPort: 'mutate' },
    { id: 'vt_e30', fromNode: 'act_boost', fromPort: 'effect', toNode: 'rule_hoare_boost', toPort: 'subject' },
    { id: 'vt_e31', fromNode: 'pred_at_max', fromPort: 'out', toNode: 'rule_view_max', toPort: 'subject' }
  ]
};
