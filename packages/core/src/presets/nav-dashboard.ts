import type { PresetDefinition } from '../types.js';

/**
 * Showcase Preset 2: Navigation Rail & Tabbed Analytics Portal (`nav_dashboard`)
 * Demonstrates collapsible `nav_rail`, `command_bar` with live search, `tab_view` (pills variant)
 * & 3 `tab_page` views, live Slider + KPI Stats + WCAG AAA StyleToken & Lean 4 safety invariants.
 */
export const NAV_DASHBOARD_PRESET: PresetDefinition = {
  key: 'nav_dashboard',
  label: 'Navigation Rail & Tabbed Analytics Portal',
  title: 'NavAnalyticsPortal',
  nodes: [
    // ViewModel & Proofs
    { id: 'st_sec', category: 'viewmodel', kind: 'state', name: 'activeSection', leanType: 'String', initValue: 'overview', x: 40, y: 40 },
    { id: 'st_col', category: 'viewmodel', kind: 'state', name: 'railCollapsed', leanType: 'Bool', initValue: 'false', x: 40, y: 185 },
    { id: 'st_tab', category: 'viewmodel', kind: 'state', name: 'activeTab', leanType: 'Nat', initValue: '0', x: 40, y: 330 },
    { id: 'st_thresh', category: 'viewmodel', kind: 'state', name: 'alertThreshold', leanType: 'Nat', initValue: '75', x: 40, y: 475 },
    { id: 'st_users', category: 'viewmodel', kind: 'state', name: 'activeUsers', leanType: 'Nat', initValue: '42', x: 40, y: 620 },
    { id: 'st_filter', category: 'viewmodel', kind: 'state', name: 'searchFilter', leanType: 'String', initValue: '', x: 40, y: 765 },

    { id: 'act_bump', category: 'viewmodel', kind: 'action', name: 'SimulateSpike', expr: 'activeUsers = Math.min(500, activeUsers + 15)', x: 310, y: 40 },
    { id: 'act_reset', category: 'viewmodel', kind: 'action', name: 'ResetTraffic', expr: 'activeUsers = 42', x: 310, y: 185 },
    { id: 'inv_thresh', category: 'viewmodel', kind: 'invariant', name: 'thresholdBounded', expr: 'alertThreshold <= 100', x: 310, y: 340 },
    { id: 'inv_users', category: 'viewmodel', kind: 'invariant', name: 'usersBounded', expr: 'activeUsers <= 500', x: 310, y: 485 },

    // WCAG AAA Design Token
    {
      id: 'sty_portal',
      category: 'design',
      kind: 'style',
      name: 'PortalBannerStyle',
      tokenName: 'portalBanner',
      bgHex: '#0f172a',
      fgHex: '#f8fafc',
      accentHex: '#38bdf8',
      borderHex: '#1e293b',
      radiusPx: 10,
      paddingPx: 14,
      fontSizePx: 13,
      minContrastX10: 70,
      x: 310,
      y: 640
    },

    // View Hierarchy: CommandBar + Collapsible NavRail + Pill TabView + 3 TabPages
    { id: 'vw_root', category: 'view', kind: 'container', name: 'PortalRoot', tag: 'main', layout: 'col', styleVariant: 'plain', x: 600, y: 200 },
    {
      id: 'vw_cmd',
      category: 'view',
      kind: 'command_bar',
      name: 'PortalCommandBar',
      title: 'Analytics Portal',
      subtitle: 'Navigation Rail + Pill Tabs',
      items: [
        { id: 'spike', label: '+15 Traffic', icon: '⚡', shortcut: '⌘U', variant: 'primary' },
        { id: 'audit', label: 'Verify SLA', icon: '✓', variant: 'default' }
      ],
      showSearch: true,
      searchPlaceholder: 'Search metrics…',
      sticky: true,
      x: 890,
      y: 30
    },
    {
      id: 'vw_rail',
      category: 'view',
      kind: 'nav_rail',
      name: 'PortalNavRail',
      brand: 'LeanUI Ops',
      variant: 'sidebar',
      items: [
        { id: 'overview', label: 'Overview', icon: '◈', badge: 'Live' },
        { id: 'telemetry', label: 'Telemetry', icon: '📊', badge: '3' },
        { id: 'alerts', label: 'Alerts', icon: '⚡', badge: 'OK' },
        { id: 'settings', label: 'Settings', icon: '⚙' }
      ],
      collapsible: true,
      defaultCollapsed: false,
      widthPx: 184,
      x: 890,
      y: 250
    },

    // Main Content inside NavRail
    { id: 'vw_banner', category: 'view', kind: 'card', name: 'RouteBanner', title: 'Live Operations', subtitle: 'Switch sidebar routes or collapse rail', footerText: '', elevated: true, x: 1190, y: 60 },
    { id: 'vw_sec_txt', category: 'view', kind: 'text', name: 'ActiveSectionBadge', tag: 'badge', staticText: 'overview', prefixText: 'Route: /', suffixText: '', x: 1490, y: 20 },
    { id: 'vw_spike_btn', category: 'view', kind: 'button', name: 'SpikeBtn', label: '⚡ Simulate Traffic (+15)', variant: 'primary', x: 1490, y: 155 },

    {
      id: 'vw_tabs',
      category: 'view',
      kind: 'tab_view',
      name: 'AnalyticsTabs',
      variant: 'pills',
      tabPosition: 'top',
      tabs: [
        { id: 'overview', label: 'Overview', icon: '◈', badge: 'Live' },
        { id: 'telemetry', label: 'Telemetry', icon: '📊', badge: 'SLA' },
        { id: 'alerts', label: 'Alerts', icon: '✓', badge: '0' }
      ],
      closable: false,
      addable: false,
      scrollable: true,
      x: 1190,
      y: 320
    },
    { id: 'tp_over', category: 'view', kind: 'tab_page', name: 'OverviewTab', title: 'Overview', icon: '◈', badge: 'Live', closable: false, disabled: false, layout: 'grid', x: 1490, y: 310 },
    { id: 'tp_tele', category: 'view', kind: 'tab_page', name: 'TelemetryTab', title: 'Telemetry', icon: '📊', badge: 'SLA', closable: false, disabled: false, layout: 'col', x: 1490, y: 470 },
    { id: 'tp_alerts', category: 'view', kind: 'tab_page', name: 'AlertsTab', title: 'Alerts', icon: '✓', badge: '0', closable: false, disabled: false, layout: 'col', x: 1490, y: 630 },

    // TabPage children
    { id: 'vw_users_stat', category: 'view', kind: 'stat', name: 'ActiveUsersStat', label: 'Active Users', staticValue: '42', unit: 'online', trend: 'up', x: 1790, y: 180 },
    { id: 'vw_thresh_stat', category: 'view', kind: 'stat', name: 'SlaThresholdStat', label: 'Alert Threshold', staticValue: '75', unit: '%', trend: 'neutral', x: 1790, y: 320 },
    { id: 'vw_load_prog', category: 'view', kind: 'progress', name: 'ThresholdProgress', label: 'SLA Envelope', max: 100, variant: 'primary', showPercent: true, x: 1790, y: 460 },
    { id: 'vw_slider', category: 'view', kind: 'slider', name: 'ThresholdSlider', label: 'Alert Threshold (%)', min: 0, max: 100, step: 5, unit: '%', x: 1790, y: 600 },
    { id: 'vw_rst_btn', category: 'view', kind: 'button', name: 'ResetTrafficBtn', label: '↺ Reset Baseline (42)', variant: 'secondary', x: 1790, y: 740 },
    { id: 'vw_ok_alert', category: 'view', kind: 'alert', name: 'SlaHealthyAlert', title: 'All SLAs Verified', staticText: 'alertThreshold <= 100 and activeUsers <= 500 hold across every reachable state.', variant: 'success', x: 1790, y: 880 }
  ],
  edges: [
    // Actions & Invariants
    { id: 'nd_e1', fromNode: 'act_bump', fromPort: 'effect', toNode: 'st_users', toPort: 'mutate' },
    { id: 'nd_e2', fromNode: 'act_reset', fromPort: 'effect', toNode: 'st_users', toPort: 'mutate' },
    { id: 'nd_e3', fromNode: 'st_thresh', fromPort: 'val', toNode: 'inv_thresh', toPort: 'check' },
    { id: 'nd_e4', fromNode: 'st_users', fromPort: 'val', toNode: 'inv_users', toPort: 'check' },

    // Root -> CommandBar + NavRail
    { id: 'nd_e5', fromNode: 'vw_root', fromPort: 'children', toNode: 'vw_cmd', toPort: 'parent' },
    { id: 'nd_e6', fromNode: 'vw_root', fromPort: 'children', toNode: 'vw_rail', toPort: 'parent' },
    { id: 'nd_e7', fromNode: 'st_filter', fromPort: 'val', toNode: 'vw_cmd', toPort: 'query' },
    { id: 'nd_e8', fromNode: 'vw_cmd', fromPort: 'onCommand', toNode: 'act_bump', toPort: 'trigger' },

    // NavRail bindings & children
    { id: 'nd_e9', fromNode: 'st_sec', fromPort: 'val', toNode: 'vw_rail', toPort: 'active' },
    { id: 'nd_e10', fromNode: 'st_col', fromPort: 'val', toNode: 'vw_rail', toPort: 'collapsed' },
    { id: 'nd_e11', fromNode: 'vw_rail', fromPort: 'children', toNode: 'vw_banner', toPort: 'parent' },
    { id: 'nd_e12', fromNode: 'vw_rail', fromPort: 'children', toNode: 'vw_tabs', toPort: 'parent' },

    // Banner children & WCAG AAA Style
    { id: 'nd_e13', fromNode: 'sty_portal', fromPort: 'style', toNode: 'vw_banner', toPort: 'style' },
    { id: 'nd_e14', fromNode: 'vw_banner', fromPort: 'children', toNode: 'vw_sec_txt', toPort: 'parent' },
    { id: 'nd_e15', fromNode: 'vw_banner', fromPort: 'children', toNode: 'vw_spike_btn', toPort: 'parent' },
    { id: 'nd_e16', fromNode: 'st_sec', fromPort: 'val', toNode: 'vw_sec_txt', toPort: 'text' },
    { id: 'nd_e17', fromNode: 'vw_spike_btn', fromPort: 'onClick', toNode: 'act_bump', toPort: 'trigger' },

    // TabView -> 3 TabPages -> Widgets
    { id: 'nd_e18', fromNode: 'st_tab', fromPort: 'val', toNode: 'vw_tabs', toPort: 'activeTab' },
    { id: 'nd_e19', fromNode: 'vw_tabs', fromPort: 'children', toNode: 'tp_over', toPort: 'parent' },
    { id: 'nd_e20', fromNode: 'vw_tabs', fromPort: 'children', toNode: 'tp_tele', toPort: 'parent' },
    { id: 'nd_e21', fromNode: 'vw_tabs', fromPort: 'children', toNode: 'tp_alerts', toPort: 'parent' },

    { id: 'nd_e22', fromNode: 'tp_over', fromPort: 'children', toNode: 'vw_users_stat', toPort: 'parent' },
    { id: 'nd_e23', fromNode: 'tp_over', fromPort: 'children', toNode: 'vw_thresh_stat', toPort: 'parent' },
    { id: 'nd_e24', fromNode: 'tp_over', fromPort: 'children', toNode: 'vw_load_prog', toPort: 'parent' },
    { id: 'nd_e25', fromNode: 'st_users', fromPort: 'val', toNode: 'vw_users_stat', toPort: 'value' },
    { id: 'nd_e26', fromNode: 'st_thresh', fromPort: 'val', toNode: 'vw_thresh_stat', toPort: 'value' },
    { id: 'nd_e27', fromNode: 'st_thresh', fromPort: 'val', toNode: 'vw_load_prog', toPort: 'value' },

    { id: 'nd_e28', fromNode: 'tp_tele', fromPort: 'children', toNode: 'vw_slider', toPort: 'parent' },
    { id: 'nd_e29', fromNode: 'tp_tele', fromPort: 'children', toNode: 'vw_rst_btn', toPort: 'parent' },
    { id: 'nd_e30', fromNode: 'st_thresh', fromPort: 'val', toNode: 'vw_slider', toPort: 'value' },
    { id: 'nd_e31', fromNode: 'vw_rst_btn', fromPort: 'onClick', toNode: 'act_reset', toPort: 'trigger' },

    { id: 'nd_e32', fromNode: 'tp_alerts', fromPort: 'children', toNode: 'vw_ok_alert', toPort: 'parent' }
  ]
};
