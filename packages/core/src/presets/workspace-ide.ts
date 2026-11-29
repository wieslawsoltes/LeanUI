import type { PresetDefinition } from '../types.js';

/**
 * Showcase Preset 1: Docking IDE & Tabbed Workbench (`workspace_ide`)
 * Demonstrates `command_bar`, `dock_layout`, 4 zone `dock_pane`s (left/center/right/bottom),
 * `tab_view` (cards variant, closable + addable) & 3 named `tab_page`s with formal Lean 4 proofs.
 */
export const WORKSPACE_IDE_PRESET: PresetDefinition = {
  key: 'workspace_ide',
  label: 'Docking IDE & Tabbed Workbench',
  title: 'WorkspaceIDE',
  nodes: [
    // ViewModel & Proofs
    { id: 'st_tab', category: 'viewmodel', kind: 'state', name: 'activeTab', leanType: 'Nat', initValue: '0', x: 40, y: 40 },
    { id: 'st_builds', category: 'viewmodel', kind: 'state', name: 'buildCount', leanType: 'Nat', initValue: '3', x: 40, y: 185 },
    { id: 'st_maxb', category: 'viewmodel', kind: 'state', name: 'maxBuilds', leanType: 'Nat', initValue: '100', x: 40, y: 330 },
    { id: 'st_query', category: 'viewmodel', kind: 'state', name: 'searchQuery', leanType: 'String', initValue: '', x: 40, y: 475 },
    { id: 'st_con', category: 'viewmodel', kind: 'state', name: 'consoleOpen', leanType: 'Bool', initValue: 'true', x: 40, y: 620 },

    { id: 'act_build', category: 'viewmodel', kind: 'action', name: 'RunBuild', expr: 'buildCount = Math.min(maxBuilds, buildCount + 1)', x: 310, y: 40 },
    { id: 'act_reset', category: 'viewmodel', kind: 'action', name: 'ResetBuilds', expr: 'buildCount = 0', x: 310, y: 185 },
    { id: 'act_next_tab', category: 'viewmodel', kind: 'action', name: 'NextTab', expr: 'activeTab = activeTab >= 2 ? 0 : activeTab + 1', x: 310, y: 330 },

    { id: 'inv_builds', category: 'viewmodel', kind: 'invariant', name: 'buildsBounded', expr: 'buildCount <= maxBuilds', x: 310, y: 485 },
    { id: 'inv_tab', category: 'viewmodel', kind: 'invariant', name: 'tabIndexValid', expr: 'activeTab <= 2', x: 310, y: 620 },

    // View Hierarchy: CommandBar + Docking Workspace + 4 Dock Panes + TabView + 3 TabPages
    { id: 'vw_shell', category: 'view', kind: 'container', name: 'WorkspaceShell', tag: 'main', layout: 'col', styleVariant: 'plain', x: 600, y: 180 },
    {
      id: 'vw_cmdbar',
      category: 'view',
      kind: 'command_bar',
      name: 'IdeCommandBar',
      title: 'LeanUI Workbench',
      subtitle: 'Docking + Tabbed IDE',
      items: [
        { id: 'build', label: 'Run Build', icon: '▶', shortcut: 'F5', variant: 'primary' },
        { id: 'prove', label: 'Prove', icon: 'λ', shortcut: '⌘P', variant: 'default' }
      ],
      showSearch: true,
      searchPlaceholder: 'Filter files or commands…',
      sticky: true,
      x: 890,
      y: 20
    },
    {
      id: 'vw_dock',
      category: 'view',
      kind: 'dock_layout',
      name: 'IdeDockWorkspace',
      title: 'IDE Docking Layout',
      leftSizePx: 175,
      rightSizePx: 185,
      bottomSizePx: 96,
      showLeft: true,
      showRight: true,
      showBottom: true,
      resizable: true,
      minHeightPx: 360,
      x: 890,
      y: 230
    },

    // 4 Dock Panes
    { id: 'pane_left', category: 'view', kind: 'dock_pane', name: 'ExplorerPane', title: 'Explorer', zone: 'left', icon: '⊞', badge: '3 files', closable: false, collapsible: true, floatable: true, x: 1190, y: 20 },
    { id: 'pane_center', category: 'view', kind: 'dock_pane', name: 'EditorPane', title: 'Documents', zone: 'center', icon: '◈', badge: 'Cards', closable: false, collapsible: false, floatable: false, x: 1190, y: 220 },
    { id: 'pane_right', category: 'view', kind: 'dock_pane', name: 'InspectorPane', title: 'Inspector', zone: 'right', icon: '⚙', badge: 'Live', closable: true, collapsible: true, floatable: true, x: 1190, y: 420 },
    { id: 'pane_bottom', category: 'view', kind: 'dock_pane', name: 'ConsolePane', title: 'Console', zone: 'bottom', icon: '▤', badge: '0 err', closable: true, collapsible: true, floatable: true, x: 1190, y: 620 },

    // Left Explorer Pane children
    {
      id: 'vw_tree',
      category: 'view',
      kind: 'tree_view',
      name: 'SolutionFiles',
      title: 'src/',
      items: [
        { id: 'f1', label: 'App.lean', badge: 'QED' },
        { id: 'f2', label: 'View.tsx', badge: 'TSX' },
        { id: 'f3', label: 'Proofs.md', badge: '2/2' }
      ],
      x: 1490,
      y: 20
    },
    { id: 'vw_next_btn', category: 'view', kind: 'button', name: 'CycleTabBtn', label: 'Next Document Tab →', variant: 'secondary', x: 1490, y: 165 },

    // Center Tabbed View + 3 Named Tab Pages
    {
      id: 'vw_tabs',
      category: 'view',
      kind: 'tab_view',
      name: 'DocumentTabs',
      variant: 'cards',
      tabPosition: 'top',
      tabs: [
        { id: 'app', label: 'App.lean', icon: 'λ', badge: 'QED', closable: false },
        { id: 'view', label: 'View.tsx', icon: '⚛', badge: 'TSX', closable: true },
        { id: 'proofs', label: 'Proofs.md', icon: '✓', badge: '2/2', closable: true }
      ],
      closable: true,
      addable: true,
      scrollable: true,
      x: 1490,
      y: 310
    },
    { id: 'tp_app', category: 'view', kind: 'tab_page', name: 'AppLeanPage', title: 'App.lean', icon: 'λ', badge: 'QED', closable: false, disabled: false, layout: 'col', x: 1790, y: 120 },
    { id: 'tp_view', category: 'view', kind: 'tab_page', name: 'ViewTsxPage', title: 'View.tsx', icon: '⚛', badge: 'TSX', closable: true, disabled: false, layout: 'col', x: 1790, y: 310 },
    { id: 'tp_proofs', category: 'view', kind: 'tab_page', name: 'ProofsPage', title: 'Proofs.md', icon: '✓', badge: '2/2', closable: true, disabled: false, layout: 'col', x: 1790, y: 500 },

    // Tab Page contents
    {
      id: 'vw_code',
      category: 'view',
      kind: 'code_block',
      name: 'LeanSourceCode',
      title: 'WorkspaceIDE.lean',
      language: 'lean4',
      staticCode: 'theorem buildsBounded : s.buildCount <= s.maxBuilds := by omega',
      showLineNumbers: true,
      x: 2090,
      y: 40
    },
    { id: 'vw_build_stat', category: 'view', kind: 'stat', name: 'VerifiedBuildsStat', label: 'Verified Builds', staticValue: '3', unit: '/ 100', trend: 'up', x: 2090, y: 190 },
    { id: 'vw_build_prog', category: 'view', kind: 'progress', name: 'BuildQuotaBar', label: 'CI Build Quota', max: 100, variant: 'primary', showPercent: true, x: 2090, y: 330 },
    { id: 'vw_build_btn', category: 'view', kind: 'button', name: 'RunBuildBtn', label: '▶ Run Verified Build', variant: 'primary', x: 2090, y: 470 },
    { id: 'vw_proof_alert', category: 'view', kind: 'alert', name: 'ProofsAlert', title: 'All Theorems QED', staticText: 'buildsBounded and tabIndexValid proved by Lean 4 omega with 0 sorry.', variant: 'success', x: 2090, y: 610 },
    { id: 'vw_reset_btn', category: 'view', kind: 'button', name: 'ResetBuildsBtn', label: '↺ Reset Build Counter', variant: 'secondary', x: 2090, y: 760 },

    // Right Inspector Pane children
    { id: 'vw_tab_stat', category: 'view', kind: 'stat', name: 'ActiveTabStat', label: 'Active Tab Index', staticValue: '0', unit: '(0..2)', trend: 'neutral', x: 1490, y: 500 },
    { id: 'vw_con_toggle', category: 'view', kind: 'toggle', name: 'ConsoleToggle', label: 'Show Output Console', x: 1490, y: 635 },

    // Bottom Console Pane child
    { id: 'vw_con_txt', category: 'view', kind: 'text', name: 'ConsoleOutput', tag: 'p', staticText: '✓ Lean 4 verification passed · 0 errors · Docking layout & tabs active.', prefixText: 'λ ', suffixText: '', x: 1490, y: 775 }
  ],
  edges: [
    // Proofs & Actions
    { id: 'wi_e1', fromNode: 'act_build', fromPort: 'effect', toNode: 'st_builds', toPort: 'mutate' },
    { id: 'wi_e2', fromNode: 'act_reset', fromPort: 'effect', toNode: 'st_builds', toPort: 'mutate' },
    { id: 'wi_e3', fromNode: 'act_next_tab', fromPort: 'effect', toNode: 'st_tab', toPort: 'mutate' },
    { id: 'wi_e4', fromNode: 'st_builds', fromPort: 'val', toNode: 'inv_builds', toPort: 'check' },
    { id: 'wi_e5', fromNode: 'st_maxb', fromPort: 'val', toNode: 'inv_builds', toPort: 'check' },
    { id: 'wi_e6', fromNode: 'st_tab', fromPort: 'val', toNode: 'inv_tab', toPort: 'check' },

    // Shell -> CommandBar + DockLayout
    { id: 'wi_e7', fromNode: 'vw_shell', fromPort: 'children', toNode: 'vw_cmdbar', toPort: 'parent' },
    { id: 'wi_e8', fromNode: 'vw_shell', fromPort: 'children', toNode: 'vw_dock', toPort: 'parent' },
    { id: 'wi_e9', fromNode: 'st_query', fromPort: 'val', toNode: 'vw_cmdbar', toPort: 'query' },
    { id: 'wi_e10', fromNode: 'vw_cmdbar', fromPort: 'onCommand', toNode: 'act_build', toPort: 'trigger' },

    // DockLayout -> 4 DockPanes
    { id: 'wi_e11', fromNode: 'vw_dock', fromPort: 'children', toNode: 'pane_left', toPort: 'parent' },
    { id: 'wi_e12', fromNode: 'vw_dock', fromPort: 'children', toNode: 'pane_center', toPort: 'parent' },
    { id: 'wi_e13', fromNode: 'vw_dock', fromPort: 'children', toNode: 'pane_right', toPort: 'parent' },
    { id: 'wi_e14', fromNode: 'vw_dock', fromPort: 'children', toNode: 'pane_bottom', toPort: 'parent' },
    { id: 'wi_e15', fromNode: 'st_con', fromPort: 'val', toNode: 'pane_bottom', toPort: 'open' },

    // Left Pane children
    { id: 'wi_e16', fromNode: 'pane_left', fromPort: 'children', toNode: 'vw_tree', toPort: 'parent' },
    { id: 'wi_e17', fromNode: 'pane_left', fromPort: 'children', toNode: 'vw_next_btn', toPort: 'parent' },
    { id: 'wi_e18', fromNode: 'vw_next_btn', fromPort: 'onClick', toNode: 'act_next_tab', toPort: 'trigger' },

    // Center Pane -> TabView -> 3 TabPages
    { id: 'wi_e19', fromNode: 'pane_center', fromPort: 'children', toNode: 'vw_tabs', toPort: 'parent' },
    { id: 'wi_e20', fromNode: 'st_tab', fromPort: 'val', toNode: 'vw_tabs', toPort: 'activeTab' },
    { id: 'wi_e21', fromNode: 'vw_tabs', fromPort: 'onTabAdd', toNode: 'act_build', toPort: 'trigger' },
    { id: 'wi_e22', fromNode: 'vw_tabs', fromPort: 'children', toNode: 'tp_app', toPort: 'parent' },
    { id: 'wi_e23', fromNode: 'vw_tabs', fromPort: 'children', toNode: 'tp_view', toPort: 'parent' },
    { id: 'wi_e24', fromNode: 'vw_tabs', fromPort: 'children', toNode: 'tp_proofs', toPort: 'parent' },

    // TabPage children & bindings
    { id: 'wi_e25', fromNode: 'tp_app', fromPort: 'children', toNode: 'vw_code', toPort: 'parent' },
    { id: 'wi_e26', fromNode: 'tp_app', fromPort: 'children', toNode: 'vw_build_stat', toPort: 'parent' },
    { id: 'wi_e27', fromNode: 'st_builds', fromPort: 'val', toNode: 'vw_build_stat', toPort: 'value' },
    { id: 'wi_e28', fromNode: 'tp_view', fromPort: 'children', toNode: 'vw_build_prog', toPort: 'parent' },
    { id: 'wi_e29', fromNode: 'tp_view', fromPort: 'children', toNode: 'vw_build_btn', toPort: 'parent' },
    { id: 'wi_e30', fromNode: 'st_builds', fromPort: 'val', toNode: 'vw_build_prog', toPort: 'value' },
    { id: 'wi_e31', fromNode: 'vw_build_btn', fromPort: 'onClick', toNode: 'act_build', toPort: 'trigger' },
    { id: 'wi_e32', fromNode: 'tp_proofs', fromPort: 'children', toNode: 'vw_proof_alert', toPort: 'parent' },
    { id: 'wi_e33', fromNode: 'tp_proofs', fromPort: 'children', toNode: 'vw_reset_btn', toPort: 'parent' },
    { id: 'wi_e34', fromNode: 'vw_reset_btn', fromPort: 'onClick', toNode: 'act_reset', toPort: 'trigger' },

    // Right & Bottom Pane children
    { id: 'wi_e35', fromNode: 'pane_right', fromPort: 'children', toNode: 'vw_tab_stat', toPort: 'parent' },
    { id: 'wi_e36', fromNode: 'pane_right', fromPort: 'children', toNode: 'vw_con_toggle', toPort: 'parent' },
    { id: 'wi_e37', fromNode: 'st_tab', fromPort: 'val', toNode: 'vw_tab_stat', toPort: 'value' },
    { id: 'wi_e38', fromNode: 'st_con', fromPort: 'val', toNode: 'vw_con_toggle', toPort: 'checked' },
    { id: 'wi_e39', fromNode: 'pane_bottom', fromPort: 'children', toNode: 'vw_con_txt', toPort: 'parent' }
  ]
};
