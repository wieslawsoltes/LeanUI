import type { PresetDefinition } from '../types.js';

export const TEMPLATED_KIT_PRESET: PresetDefinition = {
  key: 'templated_kit',
  label: 'Templated Controls & Resources Kit',
  title: 'TemplatedDesignStudio',
  nodes: [
    /* Design System & Resource Dictionary Layer */
    {
      id: 'res_tokens',
      category: 'design',
      kind: 'resource',
      name: 'DesignResources',
      locales: ['en', 'de'],
      entries: [
        { key: 'brandTitle', kind: 'string', values: { en: 'Templated Control Kit', de: 'Vorlagen-Baukasten' } },
        { key: 'metricSub', kind: 'string', values: { en: 'Live ResourceDictionary token binding', de: 'Live-Ressourcen-Tokenbindung' } },
        { key: 'boostCta', kind: 'string', values: { en: 'Boost Confidence +1', de: 'Vertrauen +1' } }
      ],
      tokens: [
        { key: 'surfaceBg', kind: 'color', value: '#f8fafc', darkValue: '#161b26', description: 'Primary card surface' },
        { key: 'surfaceFg', kind: 'color', value: '#0f172a', darkValue: '#f1f5f9', description: 'Primary text ink' },
        { key: 'brandAccent', kind: 'color', value: '#2563eb', darkValue: '#38bdf8', description: 'Brand highlight brush' },
        { key: 'successAccent', kind: 'color', value: '#059669', darkValue: '#10b981', description: 'Verified badge brush' },
        { key: 'cardRadius', kind: 'radius', value: '10px', description: 'Unified card corner radius' }
      ],
      x: 40,
      y: 50
    },
    {
      id: 'tpl_metric',
      category: 'design',
      kind: 'control_template',
      name: 'MetricTileTemplate',
      templateName: 'MetricTile',
      targetKind: 'card',
      description: 'Reusable KPI tile styled with Resource tokens, TemplateBinding & ContentPresenter',
      props: [
        { name: 'title', propType: 'String', defaultValue: 'KPI Metric' },
        { name: 'badge', propType: 'String', defaultValue: 'VERIFIED' },
        { name: 'subtitle', propType: 'String', defaultValue: '{res:metricSub}' },
        { name: 'accent', propType: 'Color', defaultValue: '{res:brandAccent}' }
      ],
      parts: [
        { id: 'p_title', kind: 'text', text: '{tpl:title}', fg: '{res:surfaceFg}', fontSize: '14px' },
        { id: 'p_badge', kind: 'badge', text: '{tpl:badge}', bg: '{tpl:accent}', fg: '#ffffff' },
        { id: 'p_sub', kind: 'text', text: '{tpl:subtitle}', fg: '{res:surfaceFg}', fontSize: '12px' },
        { id: 'p_slot', kind: 'content_presenter', padding: '6px 0 0 0' }
      ],
      stateTriggers: [
        { state: 'hover', border: '{res:brandAccent}' },
        { state: 'disabled', opacity: 0.5 }
      ],
      x: 340,
      y: 50
    },
    {
      id: 'tpl_action',
      category: 'design',
      kind: 'control_template',
      name: 'ActionPillTemplate',
      templateName: 'ActionPill',
      targetKind: 'button',
      description: 'Templated action surface with hover trigger and localized resource label',
      props: [
        { name: 'headline', propType: 'String', defaultValue: '{res:boostCta}' },
        { name: 'tag', propType: 'String', defaultValue: 'ACTION' }
      ],
      parts: [
        { id: 'pa_tag', kind: 'badge', text: '{tpl:tag}', bg: '{res:successAccent}', fg: '#ffffff' },
        { id: 'pa_btn', kind: 'button', text: '{tpl:headline}', bg: '{res:brandAccent}', fg: '#ffffff' }
      ],
      stateTriggers: [
        { state: 'hover', bg: '{res:brandAccent}' },
        { state: 'disabled', opacity: 0.45 }
      ],
      x: 340,
      y: 250
    },

    /* ViewModel Layer */
    {
      id: 'st_rating',
      category: 'viewmodel',
      kind: 'state',
      name: 'rating',
      leanType: 'Nat',
      initValue: '4',
      x: 40,
      y: 340
    },
    {
      id: 'st_category',
      category: 'viewmodel',
      kind: 'state',
      name: 'category',
      leanType: 'String',
      initValue: 'Verified',
      x: 40,
      y: 500
    },
    {
      id: 'st_accent',
      category: 'viewmodel',
      kind: 'state',
      name: 'accentColor',
      leanType: 'String',
      initValue: '#2563eb',
      x: 40,
      y: 660
    },
    {
      id: 'st_release',
      category: 'viewmodel',
      kind: 'state',
      name: 'releaseDate',
      leanType: 'String',
      initValue: '2026-12-01',
      x: 40,
      y: 820
    },
    {
      id: 'col_scores',
      category: 'viewmodel',
      kind: 'collection',
      name: 'componentScores',
      itemName: 'ComponentScore',
      schema: [
        { name: 'name', type: 'String' },
        { name: 'coverage', type: 'Nat' }
      ],
      initialRows: [
        { name: 'Templates', coverage: 100 },
        { name: 'Resources', coverage: 96 },
        { name: 'A11y', coverage: 92 },
        { name: 'Proofs', coverage: 100 }
      ],
      x: 340,
      y: 500
    },
    {
      id: 'act_boost',
      category: 'viewmodel',
      kind: 'action',
      name: 'BoostRating',
      expr: 'rating = Math.min(5, rating + 1)',
      x: 340,
      y: 680
    },
    {
      id: 'inv_rating',
      category: 'viewmodel',
      kind: 'invariant',
      name: 'ratingBounded',
      expr: 'rating <= 5',
      x: 340,
      y: 840
    },

    /* Visual Layer — Templated Controls + Expanded UI Elements */
    {
      id: 'vw_root',
      category: 'view',
      kind: 'container',
      name: 'KitRoot',
      tag: 'main',
      layout: 'col',
      styleVariant: 'card',
      x: 680,
      y: 120
    },
    {
      id: 'vw_crumbs',
      category: 'view',
      kind: 'breadcrumb',
      name: 'KitBreadcrumbs',
      items: ['Design System', 'Resources', 'Templated Controls'],
      separator: '›',
      x: 1000,
      y: 40
    },
    {
      id: 'vw_grid',
      category: 'view',
      kind: 'grid',
      name: 'TemplateGrid',
      columns: 2,
      minColWidthPx: 220,
      gapPx: 12,
      x: 1000,
      y: 180
    },
    {
      id: 'vw_tc_metric',
      category: 'view',
      kind: 'templated_control',
      name: 'RatingTile',
      templateName: 'MetricTile',
      propValues: {
        title: '{res:brandTitle}',
        badge: '5★ MAX',
        subtitle: '{res:metricSub}',
        accent: '{res:brandAccent}'
      },
      ariaLabel: 'Rating templated metric tile',
      x: 1320,
      y: 100
    },
    {
      id: 'vw_rating',
      category: 'view',
      kind: 'rating',
      name: 'QualityRating',
      label: 'Design Quality',
      maxStars: 5,
      readonly: false,
      x: 1640,
      y: 100
    },
    {
      id: 'vw_tc_action',
      category: 'view',
      kind: 'templated_control',
      name: 'BoostActionCard',
      templateName: 'ActionPill',
      propValues: {
        headline: '{res:boostCta}',
        tag: 'VERIFIED'
      },
      ariaLabel: 'Boost rating templated action button',
      x: 1320,
      y: 300
    },
    {
      id: 'vw_chips',
      category: 'view',
      kind: 'chip_group',
      name: 'CategoryChips',
      label: 'Component Filter',
      options: ['All', 'Verified', 'Templates', 'Charts'],
      x: 1000,
      y: 420
    },
    {
      id: 'vw_color',
      category: 'view',
      kind: 'color_picker',
      name: 'AccentPicker',
      label: 'Theme Accent Brush',
      presets: ['#2563eb', '#059669', '#d97706', '#7c3aed', '#dc2626'],
      showContrastBadge: true,
      x: 1000,
      y: 580
    },
    {
      id: 'vw_date',
      category: 'view',
      kind: 'date_picker',
      name: 'ReleaseDatePicker',
      label: 'Target Release',
      mode: 'date',
      x: 1000,
      y: 740
    },
    {
      id: 'vw_chart',
      category: 'view',
      kind: 'chart',
      name: 'CoverageChart',
      chartType: 'bar',
      title: 'Verification Coverage (%)',
      labelField: 'name',
      valueField: 'coverage',
      accentHex: '#059669',
      heightPx: 145,
      x: 1320,
      y: 500
    },
    {
      id: 'vw_tree',
      category: 'view',
      kind: 'tree_view',
      name: 'ResourceTree',
      title: 'Resource & Template Tree',
      items: [
        { id: 'res', label: 'DesignResources', badge: '5 tokens' },
        { id: 'c1', label: 'surfaceBg / surfaceFg', parentId: 'res', badge: 'color' },
        { id: 'c2', label: 'brandAccent', parentId: 'res', badge: 'brush' },
        { id: 'tpls', label: 'ControlTemplates', badge: '2' },
        { id: 't1', label: 'MetricTile', parentId: 'tpls', badge: 'card' },
        { id: 't2', label: 'ActionPill', parentId: 'tpls', badge: 'btn' }
      ],
      x: 1320,
      y: 680
    }
  ],
  edges: [
    { id: 'tk_e1', fromNode: 'res_tokens', fromPort: 'res', toNode: 'tpl_metric', toPort: 'res' },
    { id: 'tk_e2', fromNode: 'res_tokens', fromPort: 'res', toNode: 'tpl_action', toPort: 'res' },
    { id: 'tk_e3', fromNode: 'tpl_metric', fromPort: 'template', toNode: 'vw_tc_metric', toPort: 'template' },
    { id: 'tk_e4', fromNode: 'tpl_action', fromPort: 'template', toNode: 'vw_tc_action', toPort: 'template' },
    { id: 'tk_e5', fromNode: 'res_tokens', fromPort: 'res', toNode: 'vw_tc_metric', toPort: 'res' },
    { id: 'tk_e6', fromNode: 'res_tokens', fromPort: 'res', toNode: 'vw_tc_action', toPort: 'res' },
    { id: 'tk_e7', fromNode: 'vw_root', fromPort: 'children', toNode: 'vw_crumbs', toPort: 'parent' },
    { id: 'tk_e8', fromNode: 'vw_root', fromPort: 'children', toNode: 'vw_grid', toPort: 'parent' },
    { id: 'tk_e9', fromNode: 'vw_grid', fromPort: 'children', toNode: 'vw_tc_metric', toPort: 'parent' },
    { id: 'tk_e10', fromNode: 'vw_grid', fromPort: 'children', toNode: 'vw_tc_action', toPort: 'parent' },
    { id: 'tk_e11', fromNode: 'vw_tc_metric', fromPort: 'children', toNode: 'vw_rating', toPort: 'parent' },
    { id: 'tk_e12', fromNode: 'vw_root', fromPort: 'children', toNode: 'vw_chips', toPort: 'parent' },
    { id: 'tk_e13', fromNode: 'vw_root', fromPort: 'children', toNode: 'vw_color', toPort: 'parent' },
    { id: 'tk_e14', fromNode: 'vw_root', fromPort: 'children', toNode: 'vw_date', toPort: 'parent' },
    { id: 'tk_e15', fromNode: 'vw_root', fromPort: 'children', toNode: 'vw_chart', toPort: 'parent' },
    { id: 'tk_e16', fromNode: 'vw_root', fromPort: 'children', toNode: 'vw_tree', toPort: 'parent' },
    { id: 'tk_e17', fromNode: 'st_rating', fromPort: 'val', toNode: 'vw_rating', toPort: 'value' },
    { id: 'tk_e18', fromNode: 'st_rating', fromPort: 'val', toNode: 'inv_rating', toPort: 'check' },
    { id: 'tk_e19', fromNode: 'st_category', fromPort: 'val', toNode: 'vw_chips', toPort: 'value' },
    { id: 'tk_e20', fromNode: 'st_accent', fromPort: 'val', toNode: 'vw_color', toPort: 'value' },
    { id: 'tk_e21', fromNode: 'st_release', fromPort: 'val', toNode: 'vw_date', toPort: 'value' },
    { id: 'tk_e22', fromNode: 'col_scores', fromPort: 'items', toNode: 'vw_chart', toPort: 'items' },
    { id: 'tk_e23', fromNode: 'vw_tc_action', fromPort: 'onClick', toNode: 'act_boost', toPort: 'trigger' },
    { id: 'tk_e24', fromNode: 'act_boost', fromPort: 'effect', toNode: 'st_rating', toPort: 'mutate' }
  ]
};
